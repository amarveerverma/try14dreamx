/**
 * DreamX Payment Adapter Interface & Implementations
 * Specifications: PRD V3.0 §13, §16.1, Implementation Plan §P6, §P7
 * Exit Criteria:
 *   - P6 #4: The test-mode adapter cannot be enabled in production.
 *   - P7 #1: Replayed or invalid webhooks create no duplicate payment or booking.
 */

import crypto from "crypto";
import Razorpay from "razorpay";

export interface CreateOrderParams {
  bookingId: string;
  bookingRef: string;
  amountPaise: number;
  currency?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  notes?: Record<string, string>;
}

export interface PaymentOrderResult {
  provider: "test_mode" | "cashfree" | "razorpay";
  orderId: string;
  paymentSessionId?: string;
  checkoutUrl?: string;
  keyId?: string;
  amountPaise: number;
  currency: string;
  status: "created" | "pending";
}

export interface CaptureResult {
  success: boolean;
  paymentId: string;
  orderId: string;
  amountPaise: number;
  status: "captured" | "failed";
  rawResponse?: Record<string, unknown>;
}

export interface RefundParams {
  bookingId: string;
  paymentId: string;
  amountPaise: number;
  reason: string;
}

export interface RefundResult {
  success: boolean;
  refundId: string;
  amountPaise: number;
  status: "initiated" | "completed" | "failed";
}

export interface PaymentAdapter {
  readonly providerName: string;
  createPaymentOrder(params: CreateOrderParams): Promise<PaymentOrderResult>;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
  capturePayment(orderId: string, paymentId: string): Promise<CaptureResult>;
  refundPayment(params: RefundParams): Promise<RefundResult>;
}

function timingSafeHexEqual(expectedHex: string, providedHex: string): boolean {
  if (!expectedHex || !providedHex) return false;
  const a = Buffer.from(expectedHex.trim(), "utf8");
  const b = Buffer.from(providedHex.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export const MIN_CUSTOM_SMART_MATCH_OFFER_PAISE = 19900;

export function getRazorpayPlanId(
  plan: "pro" | "elite",
  billingCycle: "monthly" | "yearly"
): string | null {
  if (plan === "pro") {
    return billingCycle === "yearly"
      ? process.env.RAZORPAY_PLAN_PRO_YEARLY?.trim() || null
      : process.env.RAZORPAY_PLAN_PRO_MONTHLY?.trim() || null;
  }
  return billingCycle === "yearly"
    ? process.env.RAZORPAY_PLAN_ELITE_YEARLY?.trim() || null
    : process.env.RAZORPAY_PLAN_ELITE_MONTHLY?.trim() || null;
}

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() &&
      process.env.RAZORPAY_KEY_SECRET?.trim()
  );
}

/**
 * TestModePaymentAdapter
 * Used ONLY in development, testing, and staging environments.
 * STRICTLY BARRED in production per P6 Exit Criteria 4.
 */
export class TestModePaymentAdapter implements PaymentAdapter {
  readonly providerName = "test_mode";

  constructor() {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "CRITICAL SECURITY VIOLATION: TestModePaymentAdapter cannot be enabled in production (PRD §16.1 & P6 Exit Criteria 4)."
      );
    }
  }

  async createPaymentOrder(params: CreateOrderParams): Promise<PaymentOrderResult> {
    if (process.env.NODE_ENV === "production") {
      throw new Error("P6 SECURITY VIOLATION: TestModePaymentAdapter barred in production.");
    }

    const orderId = `test_order_${params.bookingRef}_${Date.now()}`;
    return {
      provider: "test_mode",
      orderId,
      paymentSessionId: `test_sess_${crypto.randomBytes(8).toString("hex")}`,
      amountPaise: params.amountPaise,
      currency: params.currency || "INR",
      status: "created",
    };
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    if (process.env.NODE_ENV === "production") {
      throw new Error("P6 SECURITY VIOLATION: TestModePaymentAdapter barred in production.");
    }
    if (!signature) return false;
    return signature.startsWith("test_sig_");
  }

  async capturePayment(orderId: string, paymentId: string): Promise<CaptureResult> {
    if (process.env.NODE_ENV === "production") {
      throw new Error("P6 SECURITY VIOLATION: TestModePaymentAdapter barred in production.");
    }
    return {
      success: true,
      paymentId: paymentId || `test_pay_${Date.now()}`,
      orderId,
      amountPaise: 0,
      status: "captured",
    };
  }

  async refundPayment(params: RefundParams): Promise<RefundResult> {
    if (process.env.NODE_ENV === "production") {
      throw new Error("P6 SECURITY VIOLATION: TestModePaymentAdapter barred in production.");
    }
    return {
      success: true,
      refundId: `test_ref_${Date.now()}`,
      amountPaise: params.amountPaise,
      status: "initiated",
    };
  }
}

/**
 * RazorpayPaymentAdapter
 * Official Standard Web Checkout, Subscriptions, Refunds & Webhook adapter.
 */
export class RazorpayPaymentAdapter implements PaymentAdapter {
  readonly providerName = "razorpay";
  private keyId: string;
  private keySecret: string;
  private webhookSecret: string;

  constructor(keyId?: string, keySecret?: string, webhookSecret?: string) {
    this.keyId = (keyId || process.env.RAZORPAY_KEY_ID || "").trim();
    this.keySecret = (keySecret || process.env.RAZORPAY_KEY_SECRET || "").trim();
    this.webhookSecret = (
      webhookSecret ||
      process.env.RAZORPAY_WEBHOOK_SECRET ||
      this.keySecret
    ).trim();
  }

  private getClient(): Razorpay {
    if (!this.keyId || !this.keySecret) {
      throw new Error(
        "Razorpay credentials missing: RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required."
      );
    }
    return new Razorpay({
      key_id: this.keyId,
      key_secret: this.keySecret,
    });
  }

  getPublicKeyId(): string {
    return (
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() ||
      this.keyId
    );
  }

  async createStandaloneOrder(params: {
    amountPaise: number;
    currency?: string;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<{
    orderId: string;
    amountPaise: number;
    currency: string;
    keyId: string;
    receipt: string;
  }> {
    const amountPaise = Math.round(Number(params.amountPaise));
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      throw new Error("Order amount must be at least 100 paise (INR 1.00).");
    }

    const client = this.getClient();
    const order = await client.orders.create({
      amount: amountPaise,
      currency: (params.currency || "INR").toUpperCase(),
      receipt: params.receipt.slice(0, 40),
      notes: params.notes || {},
    });

    return {
      orderId: order.id,
      amountPaise: Number(order.amount),
      currency: order.currency,
      keyId: this.getPublicKeyId(),
      receipt: order.receipt || params.receipt,
    };
  }

  async createSubscription(params: {
    planId: string;
    totalCount: number;
    notes?: Record<string, string>;
  }): Promise<{
    subscriptionId: string;
    planId: string;
    status: string;
    keyId: string;
  }> {
    const client = this.getClient();
    const sub = await client.subscriptions.create({
      plan_id: params.planId,
      total_count: params.totalCount,
      customer_notify: 1,
      notes: params.notes || {},
    });

    return {
      subscriptionId: sub.id,
      planId: params.planId,
      status: sub.status,
      keyId: this.getPublicKeyId(),
    };
  }

  async cancelSubscription(
    subscriptionId: string,
    cancelAtCycleEnd = true
  ): Promise<boolean> {
    if (!subscriptionId || !subscriptionId.startsWith("sub_")) return false;
    const client = this.getClient();
    await client.subscriptions.cancel(subscriptionId, cancelAtCycleEnd);
    return true;
  }

  async createPaymentOrder(params: CreateOrderParams): Promise<PaymentOrderResult> {
    const order = await this.createStandaloneOrder({
      amountPaise: params.amountPaise,
      currency: params.currency || "INR",
      receipt: params.bookingRef,
      notes: {
        booking_id: params.bookingId,
        booking_ref: params.bookingRef,
        customer_email: params.customerEmail,
        ...(params.notes || {}),
      },
    });

    return {
      provider: "razorpay",
      orderId: order.orderId,
      keyId: order.keyId,
      amountPaise: order.amountPaise,
      currency: order.currency,
      status: "created",
    };
  }

  verifyOrderSignature(params: {
    orderId: string;
    paymentId: string;
    signature: string;
  }): boolean {
    if (!this.keySecret) return false;
    const expected = crypto
      .createHmac("sha256", this.keySecret)
      .update(`${params.orderId}|${params.paymentId}`)
      .digest("hex");
    return timingSafeHexEqual(expected, params.signature);
  }

  verifySubscriptionSignature(params: {
    paymentId: string;
    subscriptionId: string;
    signature: string;
  }): boolean {
    if (!this.keySecret) return false;
    const expected = crypto
      .createHmac("sha256", this.keySecret)
      .update(`${params.paymentId}|${params.subscriptionId}`)
      .digest("hex");
    return timingSafeHexEqual(expected, params.signature);
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    if (!this.webhookSecret || !signature) return false;
    const expected = crypto
      .createHmac("sha256", this.webhookSecret)
      .update(rawBody)
      .digest("hex");
    return timingSafeHexEqual(expected, signature);
  }

  async capturePayment(orderId: string, paymentId: string): Promise<CaptureResult> {
    if (!paymentId || !paymentId.startsWith("pay_")) {
      return {
        success: false,
        paymentId,
        orderId,
        amountPaise: 0,
        status: "failed",
      };
    }

    const client = this.getClient();
    const payment = await client.payments.fetch(paymentId);

    if (
      orderId &&
      orderId.startsWith("order_") &&
      payment.order_id &&
      payment.order_id !== orderId
    ) {
      return {
        success: false,
        paymentId,
        orderId,
        amountPaise: Number(payment.amount || 0),
        status: "failed",
        rawResponse: payment as unknown as Record<string, unknown>,
      };
    }

    let finalPayment = payment;
    if (payment.status === "authorized") {
      finalPayment = await client.payments.capture(
        paymentId,
        Number(payment.amount),
        payment.currency || "INR"
      );
    }

    const isSuccess = finalPayment.status === "captured";
    return {
      success: isSuccess,
      paymentId: finalPayment.id,
      orderId: finalPayment.order_id || orderId,
      amountPaise: Number(finalPayment.amount || 0),
      status: isSuccess ? "captured" : "failed",
      rawResponse: finalPayment as unknown as Record<string, unknown>,
    };
  }

  async fetchOrder(orderId: string): Promise<{
    id: string;
    amountPaise: number;
    status: string;
    notes: Record<string, string>;
  }> {
    const client = this.getClient();
    const order = await client.orders.fetch(orderId);
    const rawNotes = (order.notes || {}) as Record<string, unknown>;
    const normalizedNotes: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawNotes)) {
      normalizedNotes[k] = String(v ?? "");
    }
    return {
      id: order.id,
      amountPaise: Number(order.amount || 0),
      status: String(order.status || ""),
      notes: normalizedNotes,
    };
  }

  async refundPayment(params: RefundParams): Promise<RefundResult> {
    if (!params.paymentId || !params.paymentId.startsWith("pay_")) {
      return {
        success: false,
        refundId: "",
        amountPaise: params.amountPaise,
        status: "failed",
      };
    }

    try {
      const client = this.getClient();
      const refund = await client.payments.refund(params.paymentId, {
        amount: Math.round(params.amountPaise),
        notes: {
          booking_id: params.bookingId,
          reason: params.reason.slice(0, 200),
        },
      });

      return {
        success: true,
        refundId: refund.id,
        amountPaise: Number(refund.amount || params.amountPaise),
        status: refund.status === "processed" ? "completed" : "initiated",
      };
    } catch {
      return {
        success: false,
        refundId: "",
        amountPaise: params.amountPaise,
        status: "failed",
      };
    }
  }
}

/**
 * CashfreePaymentAdapter
 * Legacy PG adapter retained when PAYMENT_PROVIDER=cashfree.
 */
export class CashfreePaymentAdapter implements PaymentAdapter {
  readonly providerName = "cashfree";
  private appId: string;
  private secretKey: string;
  private apiEndpoint: string;

  constructor(appId?: string, secretKey?: string, isSandbox = false) {
    this.appId = appId || process.env.CASHFREE_APP_ID || "";
    this.secretKey = secretKey || process.env.CASHFREE_SECRET_KEY || "";
    this.apiEndpoint = isSandbox
      ? "https://sandbox.cashfree.com/pg"
      : "https://api.cashfree.com/pg";
  }

  async createPaymentOrder(params: CreateOrderParams): Promise<PaymentOrderResult> {
    if (!this.appId || !this.secretKey) {
      throw new Error("Cashfree credentials missing: CASHFREE_APP_ID and CASHFREE_SECRET_KEY are required.");
    }

    const payload = {
      order_id: params.bookingRef,
      order_amount: (params.amountPaise / 100).toFixed(2),
      order_currency: "INR",
      customer_details: {
        customer_id: `cust_${params.bookingId.slice(0, 8)}`,
        customer_name: params.customerName,
        customer_email: params.customerEmail,
        customer_phone: params.customerPhone || "9999999999",
      },
      order_meta: {
        return_url: `${process.env.NEXT_PUBLIC_APP_URL || "https://try14dreamx.vercel.app"}/dashboard/bookings?order_id={order_id}`,
      },
      order_tags: {
        booking_id: params.bookingId,
        booking_ref: params.bookingRef,
      },
    };

    const res = await fetch(`${this.apiEndpoint}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-version": "2023-08-01",
        "x-client-id": this.appId,
        "x-client-secret": this.secretKey,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Cashfree Order Creation Failed: ${res.status} - ${errText}`);
    }

    const data = await res.json();
    return {
      provider: "cashfree",
      orderId: data.order_id,
      paymentSessionId: data.payment_session_id,
      amountPaise: params.amountPaise,
      currency: "INR",
      status: "created",
    };
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    if (!this.secretKey || !signature) return false;
    try {
      const computed = crypto
        .createHmac("sha256", this.secretKey)
        .update(rawBody)
        .digest("base64");
      return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(signature));
    } catch {
      return false;
    }
  }

  async capturePayment(orderId: string, paymentId: string): Promise<CaptureResult> {
    const res = await fetch(`${this.apiEndpoint}/orders/${orderId}/payments/${paymentId}`, {
      method: "GET",
      headers: {
        "x-api-version": "2023-08-01",
        "x-client-id": this.appId,
        "x-client-secret": this.secretKey,
      },
    });

    if (!res.ok) {
      return {
        success: false,
        paymentId,
        orderId,
        amountPaise: 0,
        status: "failed",
      };
    }

    const data = await res.json();
    const isSuccess = data.payment_status === "SUCCESS";
    return {
      success: isSuccess,
      paymentId,
      orderId,
      amountPaise: Math.round(Number(data.payment_amount) * 100),
      status: isSuccess ? "captured" : "failed",
      rawResponse: data,
    };
  }

  async refundPayment(params: RefundParams): Promise<RefundResult> {
    const res = await fetch(`${this.apiEndpoint}/orders/${params.bookingId}/refunds`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-version": "2023-08-01",
        "x-client-id": this.appId,
        "x-client-secret": this.secretKey,
      },
      body: JSON.stringify({
        refund_amount: (params.amountPaise / 100).toFixed(2),
        refund_id: `ref_${Date.now()}`,
        refund_note: params.reason,
      }),
    });

    if (!res.ok) {
      return {
        success: false,
        refundId: "",
        amountPaise: params.amountPaise,
        status: "failed",
      };
    }

    const data = await res.json();
    return {
      success: true,
      refundId: data.refund_id,
      amountPaise: params.amountPaise,
      status: data.refund_status === "SUCCESS" ? "completed" : "initiated",
    };
  }
}

/**
 * Factory getter enforcing P6 Exit Criteria 4:
 * TestModePaymentAdapter cannot be instantiated or used in production.
 */
export function getPaymentAdapter(): PaymentAdapter {
  const isProduction = process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
  const configuredProvider = (process.env.PAYMENT_PROVIDER || "").trim().toLowerCase();

  if (configuredProvider === "test_mode") {
    if (isProduction) {
      throw new Error(
        "CRITICAL ERROR: PAYMENT_PROVIDER cannot be set to 'test_mode' in production (P6 Exit Criteria 4)."
      );
    }
    return new TestModePaymentAdapter();
  }

  if (configuredProvider === "cashfree") {
    return new CashfreePaymentAdapter(
      process.env.CASHFREE_APP_ID,
      process.env.CASHFREE_SECRET_KEY,
      !isProduction
    );
  }

  if (isRazorpayConfigured()) {
    return new RazorpayPaymentAdapter();
  }

  if (isProduction) {
    if (process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY) {
      return new CashfreePaymentAdapter(
        process.env.CASHFREE_APP_ID,
        process.env.CASHFREE_SECRET_KEY,
        false
      );
    }
    throw new Error(
      "Razorpay credentials missing: RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required in production."
    );
  }

  return new TestModePaymentAdapter();
}
