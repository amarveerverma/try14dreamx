import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { isRazorpayConfigured, RazorpayPaymentAdapter } from "@/lib/payments/adapter";
import { validateAsyncVideoLink } from "@/lib/media/async-video-provider";
import { CANONICAL_SERVICES } from "@/config/services";
import type { ServiceCode } from "@/lib/supabase/types";
import { attachBookingAnonymity } from "@/lib/privacy/anonymous-mode";

const ASYNC_CODES = new Set(["A01", "A02", "A03", "A04"]);

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const step = String(body?.step || "create_order") as "create_order" | "confirm";
    const serviceCode = String(body?.serviceCode || "").trim().toUpperCase() as ServiceCode;
    const mentorId = body?.mentorId ? String(body.mentorId) : null;
    const artifactUrls = Array.isArray(body?.artifactUrls)
      ? body.artifactUrls.map((u: unknown) => String(u || "").trim()).filter(Boolean)
      : [];
    const studentNote = String(body?.studentNote || "").trim();
    const isAnonymousMode = Boolean(body?.isAnonymousMode);
    const sharedDocumentIds = Array.isArray(body?.sharedDocumentIds)
      ? body.sharedDocumentIds.map(String)
      : [];
    const redactedResumeText = body?.redactedResumeText ? String(body.redactedResumeText) : null;

    if (!ASYNC_CODES.has(serviceCode)) {
      return NextResponse.json(
        { error: "Unsupported Async Roast & Fix SKU. Choose A01–A04." },
        { status: 400 }
      );
    }

    const videoCheck = validateAsyncVideoLink(body?.studentVideoLink, { isAnonymousMode });
    if (!videoCheck.valid) {
      return NextResponse.json({ error: videoCheck.error }, { status: 400 });
    }

    const svc = CANONICAL_SERVICES[serviceCode];
    const amountPaise = svc.listPricePaise;

    if (step === "create_order") {
      if (!isRazorpayConfigured()) {
        return NextResponse.json({
          success: true,
          razorpayRequired: false,
          amountPaise,
        });
      }

      const adapter = new RazorpayPaymentAdapter();
      const order = await adapter.createStandaloneOrder({
        amountPaise,
        currency: "INR",
        receipt: `roast_${serviceCode}_${auth.user.id.slice(0, 8)}_${Date.now()}`,
        notes: {
          purpose: "async_roast",
          student_id: auth.user.id,
          service_code: serviceCode,
        },
      });

      return NextResponse.json({
        success: true,
        razorpayRequired: true,
        orderId: order.orderId,
        amountPaise: order.amountPaise,
        currency: order.currency,
        keyId: order.keyId,
      });
    }

    const razorpayOrderId = String(body?.razorpayOrderId || body?.razorpay_order_id || "").trim();
    const razorpayPaymentId = String(
      body?.razorpayPaymentId || body?.razorpay_payment_id || ""
    ).trim();
    const razorpaySignature = String(
      body?.razorpaySignature || body?.razorpay_signature || ""
    ).trim();

    if (isRazorpayConfigured()) {
      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        return NextResponse.json(
          { error: "Missing Razorpay payment confirmation fields." },
          { status: 400 }
        );
      }
      const adapter = new RazorpayPaymentAdapter();
      const valid = adapter.verifyOrderSignature({
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        signature: razorpaySignature,
      });
      if (!valid) {
        return NextResponse.json({ error: "Invalid payment signature." }, { status: 400 });
      }
    }

    const { data: created, error: rpcErr } = await auth.supabase.rpc(
      "create_async_roast_booking" as never,
      {
        p_student_id: auth.user.id,
        p_service_code: serviceCode,
        p_mentor_id: mentorId,
        p_artifact_urls: artifactUrls,
        p_student_note: studentNote || null,
        p_student_video_link: videoCheck.normalizedUrl,
        p_payment_reference: razorpayPaymentId || `roast_${Date.now()}`,
      } as never
    );

    if (rpcErr) {
      return NextResponse.json({ error: rpcErr.message }, { status: 400 });
    }

    const createdObj =
      created && typeof created === "object" ? (created as Record<string, unknown>) : {};
    if (createdObj.booking_id && (isAnonymousMode || sharedDocumentIds.length > 0)) {
      await attachBookingAnonymity({
        bookingId: String(createdObj.booking_id),
        studentId: auth.user.id,
        isAnonymousMode,
        sharedDocumentIds,
        redactedResumeText,
      });
    }

    return NextResponse.json({
      success: true,
      asyncBooking: created,
      message: `${svc.mvpDisplayTitle} submitted! Expect your structured teardown within 48 hours.`,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Async Roast & Fix checkout failed." },
      { status: 500 }
    );
  }
}
