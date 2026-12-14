import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";

const ASYNC_ROAST_CODES = new Set(["A01", "A02", "A03", "A04"]);

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const asyncReviewId = String(searchParams.get("asyncReviewId") || "").trim();
    const reportId = String(searchParams.get("reportId") || "").trim();

    if (!asyncReviewId && !reportId) {
      return NextResponse.json(
        { error: "asyncReviewId is required." },
        { status: 400 }
      );
    }

    let baseTimestamp: string | null = null;
    let isDelivered = false;
    let existingQuery = auth.supabase
      .from("fix_verification_requests" as never)
      .select("*");

    if (asyncReviewId) {
      const { data: asyncRow } = await auth.supabase
        .from("async_reviews" as never)
        .select("id, student_id, mentor_id, service_code, status, submitted_at, created_at")
        .eq("id", asyncReviewId)
        .maybeSingle();

      const ar = asyncRow as Record<string, unknown> | null;
      if (!ar || String(ar.student_id) !== auth.user.id) {
        return NextResponse.json({ error: "Async review not found." }, { status: 404 });
      }
      if (!ASYNC_ROAST_CODES.has(String(ar.service_code || ""))) {
        return NextResponse.json({
          success: true,
          asyncReviewId,
          pricePaise: 14900,
          isEligible: false,
          isWithinWindow: false,
          hoursRemaining: 0,
          priorityExpired: false,
          existingRequest: null,
          reason: "7-Day Fix Verification is exclusively available for A01–A04 Async Roast & Fix services.",
        });
      }
      baseTimestamp = String(ar.submitted_at || ar.created_at);
      isDelivered = ar.status === "submitted";
      existingQuery = existingQuery.eq("original_async_review_id", asyncReviewId);
    } else {
      const { data: report } = await auth.supabase
        .from("session_reports")
        .select("id, booking_id, student_id, mentor_id, submitted_at, created_at, report_status")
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
        return NextResponse.json({
          success: true,
          reportId,
          pricePaise: 14900,
          isEligible: false,
          isWithinWindow: false,
          hoursRemaining: 0,
          priorityExpired: false,
          existingRequest: null,
          reason: "7-Day Fix Verification (V01) applies only to Async Roast & Fix (A01–A04) reviews.",
        });
      }

      baseTimestamp = report.submitted_at || report.created_at;
      isDelivered = report.report_status === "submitted";
      existingQuery = existingQuery.eq("original_report_id", reportId);
    }

    const baseDate = new Date(baseTimestamp || Date.now());
    const eligibleUntil = new Date(baseDate.getTime() + 7 * 24 * 60 * 60 * 1000);
    const now = new Date();
    const isWithinWindow = isDelivered && now <= eligibleUntil;

    const { data: existing } = await existingQuery
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const ext = existing as Record<string, unknown> | null;
    const priorityExpired =
      ext?.status === "awaiting_original_mentor" &&
      ext?.priority_expires_at &&
      new Date(String(ext.priority_expires_at)) < now;

    return NextResponse.json({
      success: true,
      asyncReviewId: asyncReviewId || null,
      reportId: reportId || null,
      pricePaise: 14900,
      isEligible: isWithinWindow && !ext,
      isWithinWindow,
      eligibleUntil: eligibleUntil.toISOString(),
      hoursRemaining: Math.max(
        0,
        Math.ceil((eligibleUntil.getTime() - now.getTime()) / (1000 * 60 * 60))
      ),
      priorityExpired: Boolean(priorityExpired),
      existingRequest: existing || null,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to check eligibility." },
      { status: 500 }
    );
  }
}
