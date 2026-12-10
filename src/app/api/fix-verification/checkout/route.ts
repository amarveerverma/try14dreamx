import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { isRazorpayConfigured, RazorpayPaymentAdapter } from "@/lib/payments/adapter";

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const step = String(body?.step || "create_order") as "create_order" | "confirm";
    const reportId = String(body?.reportId || "").trim();
    const revisedArtifactUrl = String(body?.revisedArtifactUrl || "").trim();
    const revisionNotes = String(body?.revisionNotes || "").trim();

    if (!reportId) {
      return NextResponse.json({ error: "reportId is required." }, { status: 400 });
    }

    const { data: report } = await auth.supabase
      .from("session_reports")
      .select("id, student_id, submitted_at, created_at, report_status")
      .eq("id", reportId)
      .maybeSingle();

    if (!report || report.student_id !== auth.user.id) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    const eligibleUntil = new Date(
      new Date(report.submitted_at || report.created_at).getTime() + 7 * 24 * 60 * 60 * 1000
    );
    if (report.report_status !== "submitted" || new Date() > eligibleUntil) {
      return NextResponse.json(
        { error: "7-day Fix Verification window has expired for this report." },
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
        receipt: `fix_${reportId.slice(0, 8)}_${Date.now()}`,
        notes: {
          purpose: "fix_verification",
          student_id: auth.user.id,
          report_id: reportId,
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
        p_original_report_id: reportId,
        p_revised_artifact_url: revisedArtifactUrl || null,
        p_revision_notes: revisionNotes || null,
        p_payment_reference: razorpayPaymentId || `fix_${Date.now()}`,
      } as never
    );

    if (rpcErr) {
      return NextResponse.json({ error: rpcErr.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      booking: created,
      message:
        "7-Day Fix Verification booked (₹149)! Your mentor has a 24-hour priority window to verify every fix.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process Fix Verification checkout." },
      { status: 500 }
    );
  }
}
