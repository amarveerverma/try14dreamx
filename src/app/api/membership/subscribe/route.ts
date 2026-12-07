import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { Database, MembershipPlan, BillingCycle } from "@/lib/supabase/types";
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

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required to subscribe to membership." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      plan,
      billingCycle = "monthly",
      paymentReference,
      razorpay_order_id,
      razorpay_subscription_id,
      razorpay_payment_id,
      razorpay_signature,
    } = body;

    if (!plan || !["free", "pro", "elite"].includes(plan)) {
      return NextResponse.json(
        { error: "Invalid membership plan. Must be 'free', 'pro', or 'elite'." },
        { status: 400 }
      );
    }

    if (!["monthly", "yearly"].includes(billingCycle)) {
      return NextResponse.json(
        { error: "Invalid billing cycle. Must be 'monthly' or 'yearly'." },
        { status: 400 }
      );
    }

    let finalPaymentRef = paymentReference ? String(paymentReference) : undefined;
    let providerSubId: string | undefined;

    const usingRazorpay =
      isRazorpayConfigured() && process.env.PAYMENT_PROVIDER !== "test_mode";

    if (plan !== "free" && usingRazorpay) {
      if (!razorpay_payment_id || !razorpay_signature || (!razorpay_order_id && !razorpay_subscription_id)) {
        return NextResponse.json(
          { error: "Verified Razorpay checkout is required before upgrading membership." },
          { status: 400 }
        );
      }

      const adapter = new RazorpayPaymentAdapter();
      const validSig = razorpay_subscription_id
        ? adapter.verifySubscriptionSignature({
            paymentId: String(razorpay_payment_id),
            subscriptionId: String(razorpay_subscription_id),
            signature: String(razorpay_signature),
          })
        : adapter.verifyOrderSignature({
            orderId: String(razorpay_order_id),
            paymentId: String(razorpay_payment_id),
            signature: String(razorpay_signature),
          });

      if (!validSig) {
        return NextResponse.json(
          { error: "Invalid Razorpay signature." },
          { status: 400 }
        );
      }

      finalPaymentRef = String(razorpay_payment_id);
      if (razorpay_subscription_id) {
        providerSubId = String(razorpay_subscription_id);
      }
    }

    const { data: result, error: rpcError } = await supabase.rpc(
      "subscribe_membership_plan",
      {
        p_user_id: user.id,
        p_plan: plan as MembershipPlan,
        p_billing_cycle: billingCycle as BillingCycle,
        p_payment_reference: finalPaymentRef,
        p_provider_subscription_id: providerSubId,
      } as never
    );

    if (rpcError) {
      return NextResponse.json(
        { error: rpcError.message || "Failed to update subscription." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      subscription: result,
      message:
        plan === "free"
          ? "Switched to Free Tier."
          : `Subscribed to ${plan.toUpperCase()} (${billingCycle}) successfully!`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
