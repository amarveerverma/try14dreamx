import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { Database, ServiceCode } from "@/lib/supabase/types";
import {
  getRazorpayPlanId,
  isRazorpayConfigured,
  MIN_CUSTOM_SMART_MATCH_OFFER_PAISE,
  RazorpayPaymentAdapter,
} from "@/lib/payments/adapter";

const MEMBERSHIP_PAISE: Record<"pro" | "elite", Record<"monthly" | "yearly", number>> = {
  pro: { monthly: 19900, yearly: 178800 },
  elite: { monthly: 39900, yearly: 418800 },
};

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {
              // Server component context
            }
          },
        },
      }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required to create a Razorpay order." },
        { status: 401 }
      );
    }

    if (!isRazorpayConfigured()) {
      return NextResponse.json(
        { error: "Razorpay credentials are not configured on the server." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const purpose = String(body?.purpose || "").trim();
    const currency = String(body?.currency || "INR").toUpperCase();
    const adapter = new RazorpayPaymentAdapter();

    if (purpose === "membership") {
      const plan = body?.plan === "elite" ? "elite" : body?.plan === "pro" ? "pro" : null;
      const billingCycle = body?.billingCycle === "yearly" ? "yearly" : "monthly";
      if (!plan) {
        return NextResponse.json(
          { error: "Invalid paid membership plan. Must be 'pro' or 'elite'." },
          { status: 400 }
        );
      }

      const amountPaise = MEMBERSHIP_PAISE[plan][billingCycle];
      const planId = getRazorpayPlanId(plan, billingCycle);
      if (planId) {
        const sub = await adapter.createSubscription({
          planId,
          totalCount: billingCycle === "yearly" ? 5 : 12,
          notes: {
            user_id: user.id,
            plan,
            billing_cycle: billingCycle,
          },
        });
        return NextResponse.json({
          success: true,
          mode: "subscription",
          subscription_id: sub.subscriptionId,
          plan_id: sub.planId,
          amount: amountPaise,
          currency: "INR",
          key_id: sub.keyId,
        });
      }

      const order = await adapter.createStandaloneOrder({
        amountPaise,
        currency,
        receipt: `sub_${plan}_${user.id.slice(0, 8)}_${Date.now()}`,
        notes: {
          purpose: "membership",
          user_id: user.id,
          plan,
          billing_cycle: billingCycle,
        },
      });
      return NextResponse.json({
        success: true,
        mode: "order",
        order_id: order.orderId,
        amount: order.amountPaise,
        currency: order.currency,
        receipt: order.receipt,
        key_id: order.keyId,
      });
    }

    let authoritativeAmountPaise = 0;
    let receipt = String(body?.receipt || `dx_${Date.now()}`);
    const notes: Record<string, string> = {
      user_id: user.id,
      purpose: purpose || "generic",
    };

    if (purpose === "booking") {
      const bookingId = String(body?.bookingId || "");
      if (!bookingId) {
        return NextResponse.json(
          { error: "bookingId is required for booking checkout." },
          { status: 400 }
        );
      }

      const { data: booking, error: bErr } = await supabase
        .from("bookings")
        .select("id, booking_ref, student_id, amount_paise, status, payment_status")
        .eq("id", bookingId)
        .eq("student_id", user.id)
        .single();

      if (bErr || !booking) {
        return NextResponse.json(
          { error: "Held booking not found for this user." },
          { status: 404 }
        );
      }
      if (booking.payment_status === "captured") {
        return NextResponse.json(
          { error: "This booking has already been paid." },
          { status: 400 }
        );
      }

      if (body?.couponCode || body?.useWalletCredit) {
        const { data: quoteV2 } = await supabase.rpc(
          "apply_checkout_wallet_and_coupon" as never,
          {
            p_booking_id: bookingId,
            p_student_id: user.id,
            p_coupon_code: body?.couponCode
              ? String(body.couponCode).trim().toUpperCase()
              : null,
            p_use_wallet_credit: Boolean(body?.useWalletCredit),
          } as never
        );
        const q = quoteV2 as Record<string, unknown> | null;
        authoritativeAmountPaise = Number(q?.final_amount_paise || booking.amount_paise);
      } else {
        authoritativeAmountPaise = Number(booking.amount_paise);
      }
      receipt = booking.booking_ref || bookingId;
      notes.booking_id = booking.id;
      notes.booking_ref = booking.booking_ref;
    } else if (purpose === "bundle") {
      const serviceCodes = Array.isArray(body?.serviceCodes) ? body.serviceCodes : [];
      if (serviceCodes.length !== 3) {
        return NextResponse.json(
          { error: "A custom bundle must contain exactly 3 services." },
          { status: 400 }
        );
      }

      const { data: pricingData, error: priceErr } = await supabase.rpc(
        "calculate_service_checkout_price",
        {
          p_student_id: user.id,
          p_is_bundle: true,
          p_bundle_service_codes: serviceCodes as ServiceCode[],
        }
      );

      if (priceErr) {
        return NextResponse.json({ error: priceErr.message }, { status: 400 });
      }
      const parsed = pricingData as Record<string, unknown> | null;
      authoritativeAmountPaise = Number(parsed?.final_amount_paise || 0);
      receipt = `bnd_${user.id.slice(0, 8)}_${Date.now()}`;
      notes.service_codes = serviceCodes.join(",");
    } else if (purpose === "smart_match") {
      const serviceCode = String(body?.serviceCode || "") as ServiceCode;
      if (!serviceCode) {
        return NextResponse.json(
          { error: "serviceCode is required for Smart Match checkout." },
          { status: 400 }
        );
      }

      const { data: pricingData, error: priceErr } = await supabase.rpc(
        "calculate_mentor_service_checkout_price",
        {
          p_student_id: user.id,
          p_service_code: serviceCode,
          p_is_bundle: Boolean(body?.isBundle),
          p_mentor_id: undefined,
        }
      );
      if (priceErr) {
        return NextResponse.json({ error: priceErr.message }, { status: 400 });
      }
      const parsed = pricingData as Record<string, unknown> | null;
      const catalogPricePaise = Number(parsed?.list_price_paise || parsed?.final_amount_paise || 0);
      const pricingMode = body?.pricingMode === "custom_offer" ? "custom_offer" : "fixed";

      if (pricingMode === "custom_offer") {
        const customOfferPaise = Math.round(Number(body?.customOfferPaise || 0));
        const issueSummary = String(body?.issueSummary || body?.preSessionNotes || "").trim();
        if (!Number.isFinite(customOfferPaise) || customOfferPaise < MIN_CUSTOM_SMART_MATCH_OFFER_PAISE) {
          return NextResponse.json(
            {
              error: `Minimum custom Smart Match offer is ₹${Math.round(
                MIN_CUSTOM_SMART_MATCH_OFFER_PAISE / 100
              )}.`,
            },
            { status: 400 }
          );
        }
        if (issueSummary.length < 10) {
          return NextResponse.json(
            { error: "Please describe the specific issue you are facing (minimum 10 characters)." },
            { status: 400 }
          );
        }
        authoritativeAmountPaise = customOfferPaise;
        notes.pricing_mode = "custom_offer";
        notes.custom_offer_paise = String(customOfferPaise);
        notes.catalog_price_paise = String(catalogPricePaise);
      } else {
        authoritativeAmountPaise = Number(parsed?.final_amount_paise || 0);
        notes.pricing_mode = "fixed";
      }

      receipt = `sm_${serviceCode}_${Date.now()}`;
      notes.service_code = serviceCode;
    } else {
      authoritativeAmountPaise = Math.round(Number(body?.amount || 0));
    }

    if (!Number.isFinite(authoritativeAmountPaise) || authoritativeAmountPaise < 100) {
      return NextResponse.json(
        { error: "Minimum order amount is 100 paise (INR 1.00)." },
        { status: 400 }
      );
    }

    const order = await adapter.createStandaloneOrder({
      amountPaise: authoritativeAmountPaise,
      currency,
      receipt,
      notes,
    });

    return NextResponse.json({
      success: true,
      mode: "order",
      order_id: order.orderId,
      amount: order.amountPaise,
      currency: order.currency,
      receipt: order.receipt,
      key_id: order.keyId,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to create Razorpay order.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
