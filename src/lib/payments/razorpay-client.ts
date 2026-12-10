"use client";

export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_subscription_id?: string;
  razorpay_signature: string;
}

export interface RazorpayCheckoutConfig {
  description: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  createOrderBody?: Record<string, unknown>;
  preCreated?: {
    mode?: "order" | "subscription";
    order_id?: string;
    subscription_id?: string;
    amount: number;
    currency?: string;
    key_id?: string;
  };
  verifyEndpoint?: string;
  verifyBody?: Record<string, unknown>;
  onStageChange?: (stageText: string) => void;
}

export type RazorpayCheckoutOutcome<T = Record<string, unknown>> =
  | { status: "verified"; data: T }
  | { status: "cancelled" }
  | { status: "failed"; error: string };

interface RazorpayWindowInstance {
  open: () => void;
  on: (
    event: "payment.failed",
    handler: (resp: { error?: { description?: string; reason?: string } }) => void
  ) => void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayWindowInstance;
}

let scriptPromise: Promise<boolean> | null = null;

/**
 * Loads Razorpay Standard Web Checkout script cleanly once per browser session.
 */
export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  const w = window as unknown as { Razorpay?: RazorpayConstructor };
  if (typeof w.Razorpay === "function") return Promise.resolve(true);

  if (!scriptPromise) {
    scriptPromise = new Promise<boolean>((resolve) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
      );
      if (existing) {
        existing.addEventListener("load", () => resolve(true), { once: true });
        existing.addEventListener("error", () => {
          scriptPromise = null;
          resolve(false);
        }, { once: true });
        return;
      }

      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => {
        scriptPromise = null;
        resolve(false);
      };
      document.body.appendChild(script);
    });
  }

  return scriptPromise;
}

/**
 * Unified Razorpay Checkout launcher for bookings, bundles, memberships, and Smart Match.
 * Creates an order/subscription if not pre-created, opens Razorpay modal, verifies
 * the HMAC-SHA256 signature on /api/verify-payment, and handles dismiss & failures.
 */
export async function launchRazorpayCheckout<T = Record<string, unknown>>(
  config: RazorpayCheckoutConfig
): Promise<RazorpayCheckoutOutcome<T>> {
  const loaded = await loadRazorpayCheckoutScript();
  if (!loaded) {
    return {
      status: "failed",
      error: "Unable to load Razorpay Checkout script. Check your network connection.",
    };
  }

  let orderPayload = config.preCreated;
  if (!orderPayload) {
    config.onStageChange?.("Creating secure Razorpay checkout order...");
    const orderRes = await fetch("/api/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config.createOrderBody || {}),
    });
    const orderJson = await orderRes.json().catch(() => ({}));
    if (!orderRes.ok) {
      return {
        status: "failed",
        error: orderJson.error || "Could not initialize Razorpay order.",
      };
    }
    orderPayload = {
      mode: orderJson.mode === "subscription" ? "subscription" : "order",
      order_id: orderJson.order_id || undefined,
      subscription_id: orderJson.subscription_id || undefined,
      amount: Number(orderJson.amount || 0),
      currency: orderJson.currency || "INR",
      key_id: orderJson.key_id || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    };
  }

  const keyId =
    orderPayload.key_id || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
  if (!keyId) {
    return {
      status: "failed",
      error: "Missing NEXT_PUBLIC_RAZORPAY_KEY_ID configuration.",
    };
  }

  const RazorpayCtor = (window as unknown as { Razorpay?: RazorpayConstructor })
    .Razorpay;
  if (!RazorpayCtor) {
    return {
      status: "failed",
      error: "Razorpay Checkout SDK unavailable in browser window.",
    };
  }

  return new Promise<RazorpayCheckoutOutcome<T>>((resolve) => {
    let settled = false;

    const finish = (outcome: RazorpayCheckoutOutcome<T>) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };

    const options: Record<string, unknown> = {
      key: keyId,
      amount: orderPayload!.amount,
      currency: orderPayload!.currency || "INR",
      name: "DreamX",
      description: config.description,
      prefill: {
        name: config.prefill?.name || undefined,
        email: config.prefill?.email || undefined,
        contact: config.prefill?.contact || undefined,
      },
      theme: {
        color: "#5145cd",
      },
      modal: {
        ondismiss: () => {
          finish({ status: "cancelled" });
        },
      },
      handler: async (response: RazorpaySuccessPayload) => {
        try {
          config.onStageChange?.("Verifying payment signature...");
          const verifyRes = await fetch(config.verifyEndpoint || "/api/verify-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...(config.verifyBody || {}),
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_subscription_id: response.razorpay_subscription_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });
          const verifyJson = await verifyRes.json().catch(() => ({}));
          if (!verifyRes.ok) {
            finish({
              status: "failed",
              error:
                verifyJson.error ||
                "Payment signature verification failed.",
            });
            return;
          }
          finish({ status: "verified", data: verifyJson as T });
        } catch (err) {
          finish({
            status: "failed",
            error:
              err instanceof Error
                ? err.message
                : "Network error during payment verification.",
          });
        }
      },
    };

    if (orderPayload!.subscription_id) {
      options.subscription_id = orderPayload!.subscription_id;
    } else if (orderPayload!.order_id) {
      options.order_id = orderPayload!.order_id;
    }

    const rzp = new RazorpayCtor(options);
    rzp.on("payment.failed", (resp) => {
      const desc =
        resp?.error?.description ||
        resp?.error?.reason ||
        "Payment failed. Please retry with another payment method.";
      finish({ status: "failed", error: desc });
    });

    rzp.open();
  });
}
