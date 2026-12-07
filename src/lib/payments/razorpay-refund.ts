import { createAdminClient } from "@/lib/supabase/service-role";
import { isRazorpayConfigured, RazorpayPaymentAdapter } from "./adapter";

export interface RazorpayRefundExecutionResult {
  triggered: boolean;
  providerRefundId?: string;
  status?: "initiated" | "completed" | "failed" | "skipped";
  message?: string;
}

/**
 * Issues a real Razorpay refund when a cancelled/disputed booking or Smart Match
 * request carries an authentic Razorpay `pay_...` transaction ID, and persists
 * the returned `provider_refund_id` on `public.refunds`.
 */
export async function executeRazorpayRefund(params: {
  bookingId?: string | null;
  requestId?: string | null;
  refundId?: string | null;
  amountPaise: number;
  reason: string;
}): Promise<RazorpayRefundExecutionResult> {
  if (!isRazorpayConfigured() || !params.amountPaise || params.amountPaise <= 0) {
    return { triggered: false, status: "skipped", message: "No refundable Razorpay amount." };
  }

  try {
    const admin = createAdminClient();
    let paymentId: string | null = null;

    if (params.bookingId) {
      const { data: booking } = await admin
        .from("bookings")
        .select("payment_reference")
        .eq("id", params.bookingId)
        .maybeSingle();

      if (booking?.payment_reference?.startsWith("pay_")) {
        paymentId = booking.payment_reference;
      } else {
        const { data: tx } = await admin
          .from("payment_transactions")
          .select("provider_payment_id")
          .eq("booking_id", params.bookingId)
          .eq("status", "captured")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (tx?.provider_payment_id?.startsWith("pay_")) {
          paymentId = tx.provider_payment_id;
        }
      }
    }

    if (!paymentId && params.requestId) {
      const { data: smReq } = await admin
        .from("smart_match_requests")
        .select("payment_reference")
        .eq("id", params.requestId)
        .maybeSingle();
      const ref = (smReq as { payment_reference?: string | null } | null)?.payment_reference;
      if (ref?.startsWith("pay_")) {
        paymentId = ref;
      }
    }

    if (!paymentId) {
      return {
        triggered: false,
        status: "skipped",
        message: "Ledger refund recorded; no external Razorpay payment ID linked.",
      };
    }

    const rzp = new RazorpayPaymentAdapter();
    const res = await rzp.refundPayment({
      bookingId: params.bookingId || params.requestId || "refund",
      paymentId,
      amountPaise: params.amountPaise,
      reason: params.reason,
    });

    if (params.refundId && res.refundId) {
      await admin
        .from("refunds")
        .update({
          provider_refund_id: res.refundId,
          status: res.status === "completed" ? "completed" : "initiated",
          updated_at: new Date().toISOString(),
        })
        .eq("id", params.refundId);
    }

    return {
      triggered: res.success,
      providerRefundId: res.refundId || undefined,
      status: res.status,
      message: res.success
        ? `Razorpay refund ${res.refundId} initiated.`
        : "Razorpay refund API call failed; recorded in ledger for manual review.",
    };
  } catch (err) {
    return {
      triggered: false,
      status: "failed",
      message: err instanceof Error ? err.message : "Refund execution error.",
    };
  }
}
