import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import {
  isRazorpayConfigured,
  MIN_CUSTOM_SMART_MATCH_OFFER_PAISE,
  RazorpayPaymentAdapter,
} from "@/lib/payments/adapter";
import { attachSmartMatchAnonymity } from "@/lib/privacy/anonymous-mode";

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

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required to request Smart Match." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      serviceCode,
      amountPaise,
      preferredWindows,
      targetRole,
      preSessionNotes,
      issueSummary,
      pricingMode: rawPricingMode,
      customOfferPaise,
      resumeUrl,
      isBundle,
      isAnonymousMode,
      sharedDocumentIds,
      redactedResumeText,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = body;

    const pricingMode = rawPricingMode === "custom_offer" ? "custom_offer" : "fixed";
    const cleanIssueSummary = String(issueSummary || preSessionNotes || "").trim();

    let paymentReference: string | undefined;
    let verifiedOrderAmountPaise: number | null = null;
    if (isRazorpayConfigured() && process.env.PAYMENT_PROVIDER !== "test_mode") {
      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return NextResponse.json(
          { error: "Verified Razorpay escrow payment is required to dispatch Smart Match." },
          { status: 400 }
        );
      }
      const adapter = new RazorpayPaymentAdapter();
      const validSig = adapter.verifyOrderSignature({
        orderId: String(razorpay_order_id),
        paymentId: String(razorpay_payment_id),
        signature: String(razorpay_signature),
      });
      if (!validSig) {
        return NextResponse.json(
          { error: "Invalid Razorpay payment signature." },
          { status: 400 }
        );
      }
      if (pricingMode === "custom_offer") {
        const fetchedOrder = await adapter.fetchOrder(String(razorpay_order_id));
        if (fetchedOrder.notes.user_id && fetchedOrder.notes.user_id !== user.id) {
          return NextResponse.json(
            { error: "Order does not belong to the authenticated student." },
            { status: 403 }
          );
        }
        verifiedOrderAmountPaise = fetchedOrder.amountPaise;
      }
      paymentReference = String(razorpay_payment_id);
    }

    if (!serviceCode) {
      return NextResponse.json(
        { error: "Missing required parameter: serviceCode." },
        { status: 400 }
      );
    }

    // Derive authoritative server-side price with eligible discounts (PRD §7.3/7.4)
    const { data: pricingData } = await supabase.rpc(
      "calculate_mentor_service_checkout_price",
      {
        p_student_id: user.id,
        p_service_code: serviceCode,
        p_is_bundle: Boolean(isBundle),
        p_mentor_id: null,
      }
    );
    const parsedPricing = pricingData as Record<string, unknown> | null;
    const catalogPricePaise = Number(
      parsedPricing?.list_price_paise || parsedPricing?.final_amount_paise || 0
    );

    let authoritativeAmount = parsedPricing?.final_amount_paise
      ? Number(parsedPricing.final_amount_paise)
      : Number(amountPaise || 0);

    if (pricingMode === "custom_offer") {
      authoritativeAmount =
        verifiedOrderAmountPaise ?? Math.round(Number(customOfferPaise || amountPaise || 0));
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
      if (cleanIssueSummary.length < 10) {
        return NextResponse.json(
          { error: "Please describe the specific issue you are facing (minimum 10 characters)." },
          { status: 400 }
        );
      }
    }

    if (!authoritativeAmount || authoritativeAmount <= 0) {
      return NextResponse.json(
        { error: "Could not compute authoritative service price." },
        { status: 400 }
      );
    }

    // Call stored procedure to create request and dispatch Wave 1 (PRD §10.3)
    const { data: result, error: rpcError } = await supabase.rpc(
      "create_smart_match_request",
      {
        p_student_id: user.id,
        p_service_code: serviceCode,
        p_amount_paise: authoritativeAmount,
        p_preferred_windows: preferredWindows || [],
        p_target_role: targetRole || null,
        p_pre_session_notes: cleanIssueSummary || preSessionNotes || null,
        p_resume_url: resumeUrl || null,
        p_payment_reference: paymentReference || null,
        p_pricing_mode: pricingMode,
        p_catalog_price_paise: catalogPricePaise || null,
        p_issue_summary: cleanIssueSummary || null,
      }
    );

    if (rpcError) {
      return NextResponse.json(
        { error: rpcError.message },
        { status: 500 }
      );
    }

    const parsedResult =
      result && typeof result === "object" ? (result as Record<string, unknown>) : {};
    if (
      parsedResult.request_id &&
      (isAnonymousMode || (Array.isArray(sharedDocumentIds) && sharedDocumentIds.length > 0))
    ) {
      await attachSmartMatchAnonymity({
        requestId: String(parsedResult.request_id),
        studentId: user.id,
        isAnonymousMode: Boolean(isAnonymousMode),
        sharedDocumentIds: Array.isArray(sharedDocumentIds) ? sharedDocumentIds.map(String) : [],
        redactedResumeText: redactedResumeText ? String(redactedResumeText) : null,
      });
    }
    return NextResponse.json({
      success: true,
      ...parsedResult,
      amountPaise: authoritativeAmount,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create Smart Match request.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
