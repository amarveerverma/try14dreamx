import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPaymentAdapter } from "@/lib/payments/adapter";
import { attachBookingAnonymity } from "@/lib/privacy/anonymous-mode";

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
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

    // 1. Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required to reserve a session." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      mentorId,
      serviceCode,
      slotId,
      sessionStart,
      sessionEnd,
      amountPaise,
      preSessionNotes,
      resumeUrl,
      couponCode,
      useWalletCredit,
      isAnonymousMode,
      sharedDocumentIds,
      redactedResumeText,
    } = body;

    if (!mentorId || !serviceCode || !sessionStart || !sessionEnd) {
      return NextResponse.json(
        { error: "Missing required booking claim parameters." },
        { status: 400 }
      );
    }

    // 2. Derive authoritative integer paise amount with verified membership discounts (PRD §7.3, P10 Exit Criteria 1 & 2)
    // Server computes price (respecting approved Level-2 mentor custom pricing); never trusts client-side unverified discounts.
    const { data: pricingData } = await supabase.rpc(
      "calculate_mentor_service_checkout_price",
      {
        p_student_id: user.id,
        p_service_code: serviceCode,
        p_is_bundle: false,
        p_mentor_id: mentorId,
      }
    );

    const parsedPricing = pricingData as Record<string, unknown> | null;
    const verifiedAmountPaise = parsedPricing?.final_amount_paise
      ? Number(parsedPricing.final_amount_paise)
      : Number(amountPaise || 59900);

    // 3. Invoke atomic slot claim function in Supabase
    // Enforces PRD §10.2 & P6 Exit Criteria 1 & 2 (single winner, 10-minute hold)
    const { data: claimResult, error: claimError } = await supabase.rpc(
      "claim_booking_slot",
      {
        p_student_id: user.id,
        p_mentor_id: mentorId,
        p_service_code: serviceCode,
        p_slot_id: slotId || null,
        p_session_start: sessionStart,
        p_session_end: sessionEnd,
        p_amount_paise: verifiedAmountPaise,
        p_pre_session_notes: preSessionNotes || null,
        p_resume_url: resumeUrl || null,
      }
    );

    if (claimError) {
      const isConflict = claimError.message.includes("SLOT_ALREADY_HELD_OR_BOOKED");
      return NextResponse.json(
        {
          error: claimError.message,
          code: isConflict ? "SLOT_CONFLICT" : "CLAIM_FAILED",
        },
        { status: isConflict ? 409 : 400 }
      );
    }

    if (isAnonymousMode || (Array.isArray(sharedDocumentIds) && sharedDocumentIds.length > 0)) {
      await attachBookingAnonymity({
        bookingId: claimResult.booking_id,
        studentId: user.id,
        isAnonymousMode: Boolean(isAnonymousMode),
        sharedDocumentIds: Array.isArray(sharedDocumentIds) ? sharedDocumentIds.map(String) : [],
        redactedResumeText: redactedResumeText ? String(redactedResumeText) : null,
      });
    }

    // 4. Atomically apply promo coupon, referral welcome discount & wallet credit if requested
    let finalQuote = pricingData as Record<string, unknown> | null;
    let finalPayablePaise = Number(claimResult.amount_paise || verifiedAmountPaise);
    if (couponCode || useWalletCredit) {
      const { data: quoteV2, error: quoteErr } = await supabase.rpc(
        "apply_checkout_wallet_and_coupon" as never,
        {
          p_booking_id: claimResult.booking_id,
          p_student_id: user.id,
          p_coupon_code: couponCode ? String(couponCode).trim().toUpperCase() : null,
          p_use_wallet_credit: Boolean(useWalletCredit),
        } as never
      );
      if (quoteErr) {
        return NextResponse.json({ error: quoteErr.message }, { status: 400 });
      }
      if (quoteV2 && typeof quoteV2 === "object") {
        finalQuote = quoteV2 as Record<string, unknown>;
        finalPayablePaise = Number(finalQuote.final_amount_paise || finalPayablePaise);
      }
    } else {
      // Check if student qualifies automatically for Referral Welcome Reward without manual coupon
      const { data: quoteAuto } = await supabase.rpc(
        "apply_checkout_wallet_and_coupon" as never,
        {
          p_booking_id: claimResult.booking_id,
          p_student_id: user.id,
          p_coupon_code: null,
          p_use_wallet_credit: false,
        } as never
      );
      if (quoteAuto && typeof quoteAuto === "object") {
        finalQuote = quoteAuto as Record<string, unknown>;
        finalPayablePaise = Number(finalQuote.final_amount_paise || finalPayablePaise);
      }
    }

    // 5. Initialize Payment Order with configured Payment Adapter
    const adapter = getPaymentAdapter();
    let paymentOrder;
    try {
      paymentOrder = await adapter.createPaymentOrder({
        bookingId: claimResult.booking_id,
        bookingRef: claimResult.booking_ref,
        amountPaise: finalPayablePaise,
        customerName: user.user_metadata?.full_name || user.email?.split("@")[0] || "Candidate",
        customerEmail: user.email || "",
        customerPhone: user.user_metadata?.phone,
      });
    } catch (pgErr: unknown) {
      const pgMsg = pgErr instanceof Error ? pgErr.message : "Payment provider initialization failed.";
      const isConfigError = pgMsg.includes("credentials missing") || pgMsg.includes("CRITICAL");
      return NextResponse.json(
        {
          error: pgMsg,
          code: isConfigError ? "PAYMENT_CONFIG_MISSING" : "PAYMENT_INIT_FAILED",
          bookingId: claimResult.booking_id,
          bookingRef: claimResult.booking_ref,
        },
        { status: isConfigError ? 503 : 502 }
      );
    }

    return NextResponse.json({
      success: true,
      bookingId: claimResult.booking_id,
      bookingRef: claimResult.booking_ref,
      status: claimResult.status,
      holdExpiresAt: claimResult.hold_expires_at,
      amountPaise: finalPayablePaise,
      pricing: finalQuote,
      paymentOrder,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to claim booking slot.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
