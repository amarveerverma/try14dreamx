import crypto from "crypto";
import fs from "fs";
import path from "path";

const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2];
    }
  }
}

import {
  getPaymentAdapter,
  getRazorpayPlanId,
  RazorpayPaymentAdapter,
} from "../src/lib/payments/adapter";

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error(`  [FAIL] ${msg}`);
    process.exit(1);
  }
  console.log(`  [PASS] ${msg}`);
}

async function main() {
  console.log("\n====================================================");
  console.log("  RAZORPAY INTEGRATION & LIVE TEST-MODE API CHECKS");
  console.log("====================================================\n");

  const detected = getPaymentAdapter();
  assert(
    detected.providerName === "razorpay" && detected instanceof RazorpayPaymentAdapter,
    "getPaymentAdapter() selects RazorpayPaymentAdapter with configured keys"
  );
  if (!(detected instanceof RazorpayPaymentAdapter)) {
    throw new Error("Expected RazorpayPaymentAdapter");
  }
  const adapter: RazorpayPaymentAdapter = detected;

  // 1. Minimum amount guard (< 100 paise)
  let rejectedUnder100 = false;
  try {
    await adapter.createStandaloneOrder({
      amountPaise: 99,
      currency: "INR",
      receipt: `rcpt_min_${Date.now()}`,
    });
  } catch {
    rejectedUnder100 = true;
  }
  assert(rejectedUnder100, "Rejects orders under 100 paise");

  // 2. Real Test-Mode Razorpay Order creation
  const order = await adapter.createStandaloneOrder({
    amountPaise: 59900,
    currency: "INR",
    receipt: `rcpt_qa_${Date.now()}`,
    notes: { qa_check: "true" },
  });
  assert(
    order.orderId.startsWith("order_") && order.amountPaise === 59900 && order.currency === "INR",
    `Created real Razorpay Test Order (${order.orderId}, amount=59900 INR paise)`
  );

  // 3. Real Test-Mode Subscription creation against all 4 plan IDs
  const plans: Array<{ tier: "pro" | "elite"; cycle: "monthly" | "yearly" }> = [
    { tier: "pro", cycle: "monthly" },
    { tier: "pro", cycle: "yearly" },
    { tier: "elite", cycle: "monthly" },
    { tier: "elite", cycle: "yearly" },
  ];

  for (const p of plans) {
    const planId = getRazorpayPlanId(p.tier, p.cycle);
    assert(Boolean(planId?.startsWith("plan_")), `Plan ID present for ${p.tier}/${p.cycle}: ${planId}`);
    const sub = await adapter.createSubscription({
      planId: planId!,
      totalCount: p.cycle === "yearly" ? 5 : 12,
      notes: { qa_plan: `${p.tier}_${p.cycle}` },
    });
    assert(
      sub.subscriptionId.startsWith("sub_"),
      `Created live Test Subscription for ${p.tier}/${p.cycle}: ${sub.subscriptionId}`
    );
  }

  // 4. HMAC-SHA256 Signature Verification (Order + Subscription + Webhook)
  const secret = process.env.RAZORPAY_KEY_SECRET!;
  const fakePaymentId = "pay_TestQa123456";
  const validOrderSig = crypto
    .createHmac("sha256", secret)
    .update(`${order.orderId}|${fakePaymentId}`)
    .digest("hex");

  assert(
    adapter.verifyOrderSignature({
      orderId: order.orderId,
      paymentId: fakePaymentId,
      signature: validOrderSig,
    }),
    "Order HMAC-SHA256 signature verification accepts valid signature"
  );
  assert(
    !adapter.verifyOrderSignature({
      orderId: order.orderId,
      paymentId: fakePaymentId,
      signature: "0".repeat(validOrderSig.length),
    }),
    "Order HMAC-SHA256 signature verification rejects tampered signature"
  );

  const fakeSubId = "sub_TestQa789";
  const validSubSig = crypto
    .createHmac("sha256", secret)
    .update(`${fakePaymentId}|${fakeSubId}`)
    .digest("hex");
  assert(
    adapter.verifySubscriptionSignature({
      paymentId: fakePaymentId,
      subscriptionId: fakeSubId,
      signature: validSubSig,
    }),
    "Subscription HMAC-SHA256 signature verification accepts valid payment_id|subscription_id signature"
  );
  assert(
    !adapter.verifySubscriptionSignature({
      paymentId: fakePaymentId,
      subscriptionId: fakeSubId,
      signature: "bad_sig",
    }),
    "Subscription HMAC-SHA256 signature verification rejects mismatched signature"
  );

  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET!;
  const rawBody = JSON.stringify({ event: "payment.captured", payload: {} });
  const validWebhookSig = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");
  assert(
    adapter.verifyWebhookSignature(rawBody, validWebhookSig),
    "Webhook HMAC-SHA256 signature passes with RAZORPAY_WEBHOOK_SECRET"
  );
  assert(
    !adapter.verifyWebhookSignature(rawBody, "tampered_webhook_sig"),
    "Webhook HMAC-SHA256 rejects invalid signature"
  );

  console.log("\nAll Razorpay backend integration checks PASSED!\n");
}

main().catch((err) => {
  console.error("Razorpay test suite failed:", err);
  process.exit(1);
});
