import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { isRazorpayConfigured, RazorpayPaymentAdapter } from "@/lib/payments/adapter";

const ASYNC_ROAST_CODES = new Set(["A01", "A02", "A03", "A04"]);

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const step = String(body?.step || "create_order") as "create_order" | "confirm";
    const asyncReviewId = String(body?.asyncReviewId || "").trim();
    const reportId = String(body?.reportId || "").trim();
    const revisedArtifactUrl = String(body?.revisedArtifactUrl || "").trim();
    const revisionNotes = String(body?.revisionNotes || "").trim();

    if (!asyncReviewId && !reportId) {
      return NextResponse.json(
        { error: "asyncReviewId is required for 7-Day Fix Verification." },
        { status: 400 }
      );
    }

    let baseTimestamp: string | null = null;
    let delivered = false;
    let targetRefId = asyncReviewId || reportId;

    if (asyncReviewId) {
      const { data: asyncRow } = await auth.supabase
        .from("async_reviews" as never)
        .select("id, student_id, service_code, status, submitted_at, created_at")
        .eq("id", asyncReviewId)
        .maybeSingle();

      const ar = asyncRow as Record<string, unknown> | null;
      if (!ar || String(ar.student_id) !== auth.user.id) {
        return NextResponse.json({ error: "Async Roast & Fix review not found." }, { status: 404 });
      }
      if (!ASYNC_ROAST_CODES.has(String(ar.service_code || ""))) {
        return NextResponse.json(
          { error: "7-Day Fix Verification applies exclusively to A01–A04 Async Roast & Fix services." },
          { status: 400 }
        );
      }
      baseTimestamp = String(ar.submitted_at || ar.created_at);
      delivered = ar.status === "submitted";
      targetRefId = asyncReviewId;
    } else {
      const { data: report } = await auth.supabase
        .from("session_reports")
        .select("id, booking_id, student_id, submitted_at, created_at, report_status")
        .eq("id", reportId)
        .maybeSingle();

      if (!report || report.student_id !== auth.user.id) {
        return NextResponse.json({ error: "Report not found." }, { status: 404 });
      }

      const { data: originBooking } = await auth.supabase
        .from("bookings")
        .select("service_code")
        .eq("id", report.booking_id)
        .maybeSingle();

      if (!ASYNC_ROAST_CODES.has(String(originBooking?.service_code || ""))) {
        return NextResponse.json(
          { error: "7-Day Fix Verification (V01) applies exclusively to A01–A04 Async Roast & Fix deliveries." },
          { status: 400 }
        );
      }
      baseTimestamp = report.submitted_at || report.created_at;
      delivered = report.report_status === "submitted";
    }

    const eligibleUntil = new Date(
      new Date(baseTimestamp || Date.now()).getTime() + 7 * 24 * 60 * 60 * 1000
    );
    if (!delivered || new Date() > eligibleUntil) {
      return NextResponse.json(
        { error: "7-day Fix Verification window has expired for this Async Roast." },
        { status: 400 }
      );
    }

    if (step === "create_order") {
      if (!isRazorpayConfigured()) {
        return NextResponse.json({
          success: true,
          razorpayRequired: false,
          amountPaise: 14900,
        });
      }

      const adapter = new RazorpayPaymentAdapter();
      const order = await adapter.createStandaloneOrder({
        amountPaise: 14900,
        currency: "INR",
        receipt: `fix_${targetRefId.slice(0, 8)}_${Date.now()}`,
        notes: {
          purpose: "fix_verification",
          student_id: auth.user.id,
          async_review_id: asyncReviewId || "",
          report_id: reportId || "",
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

    // step === "confirm"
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
        return NextResponse.json(
          { error: "Invalid Razorpay payment signature." },
          { status: 400 }
        );
      }
    }

    const { data: created, error: rpcErr } = await auth.supabase.rpc(
      "create_fix_verification_booking" as never,
      {
        p_student_id: auth.user.id,
        p_original_report_id: reportId || null,
        p_revised_artifact_url: revisedArtifactUrl || null,
        p_revision_notes: revisionNotes || null,
        p_payment_reference: razorpayPaymentId || `fix_${Date.now()}`,
        p_original_async_review_id: asyncReviewId || null,
      } as never
    );

    if (rpcErr) {
      return NextResponse.json({ error: rpcErr.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      booking: created,
      message:
        "7-Day Fix Verification booked (₹149)! Your Async Roast mentor has a 24-hour priority window to verify every fix.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process Fix Verification checkout." },
      { status: 500 }
    );
  }
}
