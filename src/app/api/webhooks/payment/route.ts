import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getPaymentAdapter, RazorpayPaymentAdapter } from "@/lib/payments/adapter";

/**
 * DreamX P7 Webhook Handler
 * Supports Razorpay (payment.captured, payment.failed, refund.processed, subscription.*),
 * Cashfree, and Dev Test Mode idempotently.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature =
      req.headers.get("x-razorpay-signature") ||
      req.headers.get("x-webhook-signature") ||
      req.headers.get("x-cashfree-signature") ||
      "";

    const adapter = getPaymentAdapter();

    // 1. Verify Webhook Signature (Barred unverified calls)
    const isValid = adapter.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid webhook signature." },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody) as Record<string, unknown>;
    const provider = adapter.providerName;

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        {
          error:
            "SUPABASE_SERVICE_ROLE_KEY is required on the server to process payment webhooks.",
          code: "SERVICE_ROLE_MISSING",
        },
        { status: 503 }
      );
    }

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    // Handle Razorpay-specific events first when event field is present
    const rzpEvent = typeof payload.event === "string" ? payload.event : "";
    const rzpPayload =
      (payload.payload as Record<string, { entity?: Record<string, unknown> }>) || {};

    if (adapter instanceof RazorpayPaymentAdapter && rzpEvent) {
      const subEntity = rzpPayload.subscription?.entity;
      const refundEntity = rzpPayload.refund?.entity;

      if (rzpEvent === "subscription.charged" && subEntity?.id) {
        const subId = String(subEntity.id);
        const { data: existingSub } = await supabaseAdmin
          .from("user_subscriptions")
          .select("id, billing_cycle")
          .eq("provider_subscription_id", subId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (existingSub) {
          const nextEnd = new Date();
          if (existingSub.billing_cycle === "yearly") {
            nextEnd.setFullYear(nextEnd.getFullYear() + 1);
          } else {
            nextEnd.setMonth(nextEnd.getMonth() + 1);
          }
          await supabaseAdmin
            .from("user_subscriptions")
            .update({
              status: "active",
              current_period_end: nextEnd.toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("id", existingSub.id);
        }

        return NextResponse.json({
          success: true,
          event: rzpEvent,
          subscription_id: subId,
        });
      }

      if (
        (rzpEvent === "subscription.cancelled" || rzpEvent === "subscription.halted") &&
        subEntity?.id
      ) {
        const subId = String(subEntity.id);
        await supabaseAdmin
          .from("user_subscriptions")
          .update({
            cancel_at_period_end: true,
            status: rzpEvent === "subscription.halted" ? "expired" : "cancelled",
            cancelled_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("provider_subscription_id", subId);

        return NextResponse.json({
          success: true,
          event: rzpEvent,
          subscription_id: subId,
        });
      }

      if (rzpEvent === "refund.processed" && refundEntity?.id) {
        await supabaseAdmin
          .from("refunds")
          .update({
            status: "completed",
            updated_at: new Date().toISOString(),
          })
          .eq("provider_refund_id", String(refundEntity.id));

        return NextResponse.json({
          success: true,
          event: rzpEvent,
          refund_id: String(refundEntity.id),
        });
      }
    }

    const rzpPaymentEntity = rzpPayload.payment?.entity;
    const rzpNotes =
      (rzpPaymentEntity?.notes as Record<string, unknown> | undefined) || {};
    const legacyData =
      (payload.data as Record<string, Record<string, unknown>> | undefined) || {};

    const providerOrderId = String(
      rzpPaymentEntity?.order_id ||
        legacyData.order?.order_id ||
        payload.orderId ||
        ""
    );
    const providerPaymentId = String(
      rzpPaymentEntity?.id ||
        legacyData.payment?.cf_payment_id ||
        payload.paymentId ||
        `pay_${Date.now()}`
    );

    const amountPaise = rzpPaymentEntity?.amount
      ? Number(rzpPaymentEntity.amount)
      : Math.round(
          Number(legacyData.payment?.payment_amount || payload.amount || 0) * 100
        );

    const paymentStatus =
      rzpEvent === "payment.captured" ||
      rzpEvent === "order.paid" ||
      rzpPaymentEntity?.status === "captured" ||
      legacyData.payment?.payment_status === "SUCCESS" ||
      payload.status === "captured"
        ? "captured"
        : rzpEvent === "payment.failed" ||
          rzpPaymentEntity?.status === "failed" ||
          payload.status === "failed"
        ? "failed"
        : "created";

    const bookingId = String(
      rzpNotes.booking_id ||
        (legacyData.order?.order_tags as Record<string, unknown> | undefined)
          ?.booking_id ||
        payload.bookingId ||
        ""
    );

    const idempotencyKey =
      req.headers.get("x-idempotency-key") ||
      req.headers.get("x-razorpay-event-id") ||
      `${provider}_${providerOrderId}_${providerPaymentId}_${paymentStatus}`;

    if (!bookingId) {
      // Non-booking payments (e.g. bundles, Smart Match, memberships) are confirmed synchronously via /api/verify-payment
      return NextResponse.json({
        success: true,
        acknowledged: true,
        event: rzpEvent || "non_booking_event",
      });
    }

    const { data: result, error: rpcError } = await supabaseAdmin.rpc(
      "process_payment_webhook",
      {
        p_idempotency_key: idempotencyKey,
        p_booking_id: bookingId,
        p_provider: provider,
        p_provider_order_id: providerOrderId,
        p_provider_payment_id: providerPaymentId,
        p_amount_paise: amountPaise,
        p_status: paymentStatus,
        p_signature: signature,
        p_raw_payload: payload,
      }
    );

    if (rpcError) {
      return NextResponse.json({ error: rpcError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Webhook processing error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
