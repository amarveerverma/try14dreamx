import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import {
  BillingCycle,
  Database,
  Json,
  MembershipPlan,
  ServiceCode,
} from "@/lib/supabase/types";
import {
  isRazorpayConfigured,
  MIN_CUSTOM_SMART_MATCH_OFFER_PAISE,
  RazorpayPaymentAdapter,
} from "@/lib/payments/adapter";
import { attachSmartMatchAnonymity } from "@/lib/privacy/anonymous-mode";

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
        { error: "Authentication required to verify payment." },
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
    const razorpay_payment_id = String(body?.razorpay_payment_id || "").trim();
    const razorpay_order_id = String(body?.razorpay_order_id || "").trim();
    const razorpay_subscription_id = String(
      body?.razorpay_subscription_id || ""
    ).trim();
    const razorpay_signature = String(body?.razorpay_signature || "").trim();

    const isSubscriptionCheckout = Boolean(razorpay_subscription_id);

    if (!razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        {
          error:
            "Missing required payment verification fields: razorpay_payment_id and razorpay_signature.",
        },
        { status: 400 }
      );
    }

    if (!isSubscriptionCheckout && !razorpay_order_id) {
      return NextResponse.json(
        {
          error:
            "Missing required order verification fields: razorpay_order_id.",
        },
        { status: 400 }
      );
    }

    const adapter = new RazorpayPaymentAdapter();
    const signatureValid = isSubscriptionCheckout
      ? adapter.verifySubscriptionSignature({
          paymentId: razorpay_payment_id,
          subscriptionId: razorpay_subscription_id,
          signature: razorpay_signature,
        })
      : adapter.verifyOrderSignature({
          orderId: razorpay_order_id,
          paymentId: razorpay_payment_id,
          signature: razorpay_signature,
        });

    if (!signatureValid) {
      return NextResponse.json(
        { error: "Invalid Razorpay payment signature. Payment rejected." },
        { status: 400 }
      );
    }

    if (purpose === "booking") {
      const bookingId = String(body?.bookingId || "");
      if (!bookingId) {
        return NextResponse.json(
          { error: "bookingId is required to confirm booking payment." },
          { status: 400 }
        );
      }

      const { data: confirmResult, error: confirmError } = await supabase.rpc(
        "confirm_booking_payment",
        {
          p_booking_id: bookingId,
          p_payment_reference: razorpay_payment_id,
          p_meeting_url: undefined,
        }
      );

      if (confirmError) {
        return NextResponse.json({ error: confirmError.message }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        verified: true,
        booking: confirmResult,
        razorpay_order_id,
        razorpay_payment_id,
      });
    }

    if (purpose === "bundle") {
      const serviceCodes = Array.isArray(body?.serviceCodes)
        ? body.serviceCodes
        : [];
      if (serviceCodes.length !== 3) {
        return NextResponse.json(
          { error: "A custom bundle must contain exactly 3 services." },
          { status: 400 }
        );
      }

      const { data: bundleResult, error: bundleErr } = await supabase.rpc(
        "purchase_service_bundle",
        {
          p_student_id: user.id,
          p_service_codes: serviceCodes as ServiceCode[],
          p_payment_reference: razorpay_payment_id,
        }
      );

      if (bundleErr) {
        return NextResponse.json({ error: bundleErr.message }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        verified: true,
        bundle: bundleResult,
        message: "Custom 3-service bundle purchased! Credits added to your vault.",
        razorpay_order_id,
        razorpay_payment_id,
      });
    }

    if (purpose === "membership") {
      const plan =
        body?.plan === "elite"
          ? "elite"
          : body?.plan === "pro"
          ? "pro"
          : null;
      const billingCycle: BillingCycle =
        body?.billingCycle === "yearly" ? "yearly" : "monthly";

      if (!plan) {
        return NextResponse.json(
          { error: "Valid plan ('pro' or 'elite') is required." },
          { status: 400 }
        );
      }

      const { data: subResult, error: subErr } = await supabase.rpc(
        "subscribe_membership_plan",
        {
          p_user_id: user.id,
          p_plan: plan as MembershipPlan,
          p_billing_cycle: billingCycle,
          p_payment_reference: razorpay_payment_id,
          p_provider_subscription_id: razorpay_subscription_id || undefined,
        } as never
      );

      if (subErr) {
        return NextResponse.json({ error: subErr.message }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        verified: true,
        subscription: subResult,
        message: `Subscribed to ${plan.toUpperCase()} (${billingCycle}) cleanly.`,
        razorpay_payment_id,
        razorpay_subscription_id: razorpay_subscription_id || null,
      });
    }

    if (purpose === "smart_match") {
      const serviceCode = String(body?.serviceCode || "") as ServiceCode;
      if (!serviceCode) {
        return NextResponse.json(
          { error: "serviceCode is required for Smart Match confirmation." },
          { status: 400 }
        );
      }

      const pricingMode = body?.pricingMode === "custom_offer" ? "custom_offer" : "fixed";
      const cleanIssueSummary = String(
        body?.issueSummary || body?.preSessionNotes || ""
      ).trim();

      const { data: pricingData } = await supabase.rpc(
        "calculate_mentor_service_checkout_price",
        {
          p_student_id: user.id,
          p_service_code: serviceCode,
          p_is_bundle: Boolean(body?.isBundle),
          p_mentor_id: undefined,
        }
      );
      const parsedPricing = pricingData as Record<string, unknown> | null;
      const catalogPricePaise = Number(
        parsedPricing?.list_price_paise || parsedPricing?.final_amount_paise || 0
      );

      let authoritativeAmount = parsedPricing?.final_amount_paise
        ? Number(parsedPricing.final_amount_paise)
        : 0;

      if (pricingMode === "custom_offer") {
        if (cleanIssueSummary.length < 10) {
          return NextResponse.json(
            { error: "Please describe the specific issue you are facing (minimum 10 characters)." },
            { status: 400 }
          );
        }

        const fetchedOrder = await adapter.fetchOrder(razorpay_order_id);
        if (fetchedOrder.notes.user_id && fetchedOrder.notes.user_id !== user.id) {
          return NextResponse.json(
            { error: "Order does not belong to the authenticated student." },
            { status: 403 }
          );
        }
        authoritativeAmount = fetchedOrder.amountPaise;

        if (authoritativeAmount < MIN_CUSTOM_SMART_MATCH_OFFER_PAISE) {
          return NextResponse.json(
            {
              error: `Minimum custom Smart Match offer is ₹${Math.round(
                MIN_CUSTOM_SMART_MATCH_OFFER_PAISE / 100
              )}.`,
            },
            { status: 400 }
          );
        }
      }

      if (!authoritativeAmount || authoritativeAmount < 100) {
        return NextResponse.json(
          { error: "Could not resolve Smart Match amount." },
          { status: 400 }
        );
      }

      const { data: smResult, error: smErr } = await supabase.rpc(
        "create_smart_match_request",
        {
          p_student_id: user.id,
          p_service_code: serviceCode,
          p_amount_paise: authoritativeAmount,
          p_preferred_windows: (body?.preferredWindows || []) as Json,
          p_target_role: body?.targetRole || undefined,
          p_pre_session_notes: cleanIssueSummary || body?.preSessionNotes || undefined,
          p_resume_url: body?.resumeUrl || undefined,
          p_payment_reference: razorpay_payment_id,
          p_pricing_mode: pricingMode,
          p_catalog_price_paise: catalogPricePaise || undefined,
          p_issue_summary: cleanIssueSummary || undefined,
        } as never
      );

      if (smErr) {
        return NextResponse.json({ error: smErr.message }, { status: 500 });
      }

      const parsedSm = smResult && typeof smResult === "object" ? (smResult as Record<string, unknown>) : {};
      if (
        parsedSm.request_id &&
        (body?.isAnonymousMode || (Array.isArray(body?.sharedDocumentIds) && body.sharedDocumentIds.length > 0))
      ) {
        await attachSmartMatchAnonymity({
          requestId: String(parsedSm.request_id),
          studentId: user.id,
          isAnonymousMode: Boolean(body?.isAnonymousMode),
          sharedDocumentIds: Array.isArray(body?.sharedDocumentIds)
            ? body.sharedDocumentIds.map(String)
            : [],
          redactedResumeText: body?.redactedResumeText ? String(body.redactedResumeText) : null,
        });
      }

      return NextResponse.json({
        success: true,
        verified: true,
        smartMatch: smResult,
        razorpay_order_id,
        razorpay_payment_id,
      });
    }

    return NextResponse.json({
      success: true,
      verified: true,
      razorpay_order_id: razorpay_order_id || null,
      razorpay_subscription_id: razorpay_subscription_id || null,
      razorpay_payment_id,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to verify payment signature.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
