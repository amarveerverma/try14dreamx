import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import { runReportQualityAudit } from "@/lib/ai/career-engine-ai";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const {
      bookingId,
      serviceCode = "S01",
      targetRole = "",
      verdict = "",
      verdictRationale = "",
      rubricScores = {},
      summaryNotes = "",
      strengths = [],
      weaknesses = [],
      actionItems = [],
    } = body || {};

    if (!bookingId) {
      return NextResponse.json({ error: "bookingId is required." }, { status: 400 });
    }

    const { data: booking } = await auth.supabase
      .from("bookings")
      .select("id, mentor_id, service_code")
      .eq("id", bookingId)
      .maybeSingle();

    if (!booking || booking.mentor_id !== auth.user.id) {
      return NextResponse.json(
        { error: "Forbidden: Only the assigned mentor can run report quality audit." },
        { status: 403 }
      );
    }

    const result = await runReportQualityAudit({
      serviceCode: String(booking.service_code || serviceCode),
      targetRole: String(targetRole || ""),
      verdict: String(verdict || ""),
      verdictRationale: String(verdictRationale || ""),
      rubricScores: rubricScores && typeof rubricScores === "object" ? rubricScores : {},
      summaryNotes: String(summaryNotes || ""),
      strengths: Array.isArray(strengths) ? strengths.map(String) : [],
      weaknesses: Array.isArray(weaknesses) ? weaknesses : [],
      actionItems: Array.isArray(actionItems) ? actionItems : [],
    });

    return NextResponse.json({
      success: true,
      audit: result.audit,
      modelUsed: result.modelUsed,
      degraded: result.degraded,
      optional: true,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run AI Quality Co-Pilot." },
      { status: 500 }
    );
  }
}
