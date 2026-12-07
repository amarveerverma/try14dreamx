import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { Database, ServiceCode } from "@/lib/supabase/types";
import { isRazorpayConfigured, RazorpayPaymentAdapter } from "@/lib/payments/adapter";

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

    const body = await req.json();
    const {
      serviceCodes,
      paymentReference,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = body;

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required to purchase service bundles." },
        { status: 401 }
      );
    }

    if (!Array.isArray(serviceCodes) || serviceCodes.length !== 3) {
      return NextResponse.json(
        { error: "A custom bundle must contain exactly 3 eligible services." },
        { status: 400 }
      );
    }

    const usingRazorpay =
      isRazorpayConfigured() && process.env.PAYMENT_PROVIDER !== "test_mode";

    let finalPaymentRef = paymentReference ? String(paymentReference) : undefined;
    if (usingRazorpay) {
      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return NextResponse.json(
          { error: "Verified Razorpay payment is required to purchase a bundle." },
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
      finalPaymentRef = String(razorpay_payment_id);
    }

    const { data: result, error: rpcError } = await supabase.rpc(
      "purchase_service_bundle",
      {
        p_student_id: user.id,
        p_service_codes: serviceCodes as ServiceCode[],
        p_payment_reference: finalPaymentRef,
      }
    );

    if (rpcError) {
      return NextResponse.json(
        { error: rpcError.message || "Failed to purchase bundle." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      bundle: result,
      message: "Custom 3-service bundle purchased successfully! Credits added to your vault.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
