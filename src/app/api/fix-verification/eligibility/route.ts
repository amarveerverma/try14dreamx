import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const reportId = String(searchParams.get("reportId") || "").trim();
    if (!reportId) {
      return NextResponse.json({ error: "reportId is required." }, { status: 400 });
    }

    const { data: report } = await auth.supabase
      .from("session_reports")
      .select("id, student_id, mentor_id, submitted_at, created_at, report_status")
      .eq("id", reportId)
      .maybeSingle();

    if (!report || report.student_id !== auth.user.id) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    const baseDate = new Date(report.submitted_at || report.created_at);
    const eligibleUntil = new Date(baseDate.getTime() + 7 * 24 * 60 * 60 * 1000);
    const now = new Date();
    const isWithinWindow = report.report_status === "submitted" && now <= eligibleUntil;

    const { data: existing } = await auth.supabase
      .from("fix_verification_requests" as never)
      .select("*")
      .eq("original_report_id", reportId)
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
      reportId,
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
