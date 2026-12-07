import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { isRazorpayConfigured, RazorpayPaymentAdapter } from "@/lib/payments/adapter";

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
      resumeUrl,
      isBundle,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = body;

    let paymentReference: string | undefined;
    if (isRazorpayConfigured() && process.env.PAYMENT_PROVIDER !== "test_mode") {
      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return NextResponse.json(
          { error: "Verified Razorpay escrow payment is required to dispatch Smart Match." },
          { status: 400 }
        );
      }
      const validSig = new RazorpayPaymentAdapter().verifyOrderSignature({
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
    const authoritativeAmount = parsedPricing?.final_amount_paise
      ? Number(parsedPricing.final_amount_paise)
      : Number(amountPaise || 0);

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
        p_pre_session_notes: preSessionNotes || null,
        p_resume_url: resumeUrl || null,
        p_payment_reference: paymentReference || null,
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
