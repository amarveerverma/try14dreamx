import { NextRequest, NextResponse } from "next/server";
import { requireAdminActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";
import { callCareerGeminiJson } from "@/lib/ai/career-engine-ai";

interface MentorInsightPayload {
  risk_level: "healthy" | "watch" | "coaching_recommended";
  summary: string;
  patterns: string[];
  coaching_actions: string[];
}

export async function GET(request: NextRequest) {
  const actor = await requireAdminActor(request);
  if (!actor.ok) return actor.response;

  try {
    const admin = createAdminClient();
    const [alertsRes, insightsRes, mentorsRes, fairnessRes] = await Promise.all([
      admin
        .from("ai_moderation_alerts" as never)
        .select("*")
        .order("created_at", { ascending: false })
        .limit(60),
      admin
        .from("ai_mentor_insights" as never)
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40),
      admin
        .from("mentor_profiles")
        .select("id, headline, verification_status, rating, reviews_count")
        .order("reviews_count", { ascending: false })
        .limit(30),
      admin
        .from("mentor_quality_snapshots" as never)
        .select("*")
        .order("computed_at", { ascending: false })
        .limit(30),
    ]);

    const mentorIds = Array.from(
      new Set([
        ...((alertsRes.data || []) as Array<{ mentor_id?: string }>).map((a) => a.mentor_id).filter(Boolean),
        ...((insightsRes.data || []) as Array<{ mentor_id?: string }>).map((i) => i.mentor_id).filter(Boolean),
        ...(mentorsRes.data || []).map((m) => m.id),
      ])
    ) as string[];

    let profilesMap: Record<string, { full_name: string | null; email: string | null }> = {};
    if (mentorIds.length > 0) {
      const { data: pRows } = await admin
        .from("profiles")
        .select("id, full_name, email")
        .in("id", mentorIds);
      profilesMap = Object.fromEntries(
        (pRows || []).map((p) => [p.id, { full_name: p.full_name, email: p.email }])
      );
    }

    return NextResponse.json({
      alerts: alertsRes.data || [],
      insights: insightsRes.data || [],
      mentors: (mentorsRes.data || []).map((m) => ({
        ...m,
        full_name: profilesMap[m.id]?.full_name || "Mentor",
        email: profilesMap[m.id]?.email || null,
      })),
      fairnessSnapshots: fairnessRes.data || [],
      profilesMap,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load trust & AI monitor data." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireAdminActor(request);
  if (!actor.ok) return actor.response;

  try {
    const body = (await request.json().catch(() => ({}))) as { mentorId?: string };
    const mentorId = String(body.mentorId || "").trim();
    if (!mentorId) {
      return NextResponse.json({ error: "mentorId is required." }, { status: 400 });
    }

    const admin = createAdminClient();
    const [mentorRes, snapshotRes, bookingsRes, reportsRes, alertsRes] = await Promise.all([
      admin.from("mentor_profiles").select("*").eq("id", mentorId).maybeSingle(),
      admin.rpc("compute_mentor_fairness_snapshot" as never, { p_mentor_id: mentorId } as never),
      admin
        .from("bookings")
        .select("id, status, service_code, session_start, session_end")
        .eq("mentor_id", mentorId)
        .order("created_at", { ascending: false })
        .limit(25),
      admin
        .from("session_reports")
        .select("*")
        .eq("mentor_id", mentorId)
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("ai_moderation_alerts" as never)
        .select("alert_kind, severity, summary, status")
        .eq("mentor_id", mentorId)
        .order("created_at", { ascending: false })
        .limit(15),
    ]);

    if (!mentorRes.data) {
      return NextResponse.json({ error: "Mentor not found." }, { status: 404 });
    }

    const bookings = bookingsRes.data || [];
    const reports = reportsRes.data || [];
    const alerts = (alertsRes.data || []) as Array<Record<string, unknown>>;
    const fairness = snapshotRes.data || {};

    const unsupportedReports = reports.filter((r) => {
      const w = (r as Record<string, unknown>).weaknesses_json;
      return !Array.isArray(w) || w.length === 0;
    }).length;

    const mentorCancellations = bookings.filter((b) => b.status === "cancelled").length;

    const prompt = [
      "You are DreamX AI Mentor Performance Analyst (Advisory Only — Admin Human Review Required).",
      "NEVER suggest auto-suspension, financial clawbacks, or penalizing mentors for strict/honest Not-Ready interview verdicts.",
      "Focus purely on SLA adherence, report evidence quality, student clarity, and constructive coaching.",
      'Return JSON: { "risk_level": "healthy"|"watch"|"coaching_recommended", "summary": string, "patterns": string[], "coaching_actions": string[] }',
      JSON.stringify({
        fairness,
        recentBookingsCount: bookings.length,
        mentorCancellations,
        recentReportsCount: reports.length,
        unsupportedReportsCount: unsupportedReports,
        openAlertsCount: alerts.filter((a) => a.status === "open").length,
        sampleAlerts: alerts.slice(0, 6),
      }),
    ].join("\n\n");

    const aiOut = await callCareerGeminiJson<MentorInsightPayload>(prompt, () => {
      const needsWatch = unsupportedReports > 1 || mentorCancellations > 1 || alerts.length > 0;
      return {
        risk_level: needsWatch ? "watch" : "healthy",
        summary: needsWatch
          ? `Observed ${unsupportedReports} reports needing richer evidence examples and ${alerts.length} recent quality flags across ${bookings.length} bookings.`
          : `Consistent delivery across ${bookings.length} recent sessions with strong fairness alignment and clear report evidence.`,
        patterns: [
          `${reports.length} recent structured reports (${unsupportedReports} without detailed weakness examples).`,
          `${mentorCancellations} mentor-initiated cancellations in last ${bookings.length} bookings.`,
        ],
        coaching_actions: [
          "Encourage optional AI Quality Co-Pilot review before submitting borderline verdicts.",
          "Share 1–2 concrete resume/interview evidence quotes per weakness to maximize actionability.",
        ],
      };
    });

    const insightData = aiOut.data;
    const { data: savedRow, error: insErr } = await admin
      .from("ai_mentor_insights" as never)
      .insert({
        mentor_id: mentorId,
        generated_by: actor.user.id,
        risk_level: insightData.risk_level || "healthy",
        summary: insightData.summary || "No summary generated.",
        patterns_json: insightData.patterns || [],
        coaching_actions_json: insightData.coaching_actions || [],
        status: "pending_review",
      } as never)
      .select("*")
      .single();

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      insight: savedRow,
      modelUsed: aiOut.modelUsed,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate mentor insight." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const actor = await requireAdminActor(request);
  if (!actor.ok) return actor.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      targetType?: "alert" | "insight";
      id?: string;
      status?: string;
      rationale?: string;
    };

    const id = String(body.id || "").trim();
    const targetType = body.targetType;
    const status = String(body.status || "").trim();
    const rationale = String(body.rationale || "").trim();

    if (!id || !targetType || !status) {
      return NextResponse.json({ error: "targetType, id, and status are required." }, { status: 400 });
    }
    if (rationale.length < 8) {
      return NextResponse.json(
        { error: "Human review rationale (at least 8 characters) is mandatory under AI Governance rules." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    if (targetType === "alert") {
      if (!["acknowledged", "dismissed", "action_taken"].includes(status)) {
        return NextResponse.json({ error: "Invalid alert status." }, { status: 400 });
      }
      const { error } = await admin
        .from("ai_moderation_alerts" as never)
        .update({
          status,
          reviewed_by: actor.user.id,
          human_rationale: rationale,
          reviewed_at: nowIso,
        } as never)
        .eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (targetType === "insight") {
      if (!["confirmed_coaching", "dismissed"].includes(status)) {
        return NextResponse.json({ error: "Invalid insight status." }, { status: 400 });
      }
      const { error } = await admin
        .from("ai_mentor_insights" as never)
        .update({
          status,
          confirmed_by: actor.user.id,
          admin_rationale: rationale,
          confirmed_at: nowIso,
        } as never)
        .eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unsupported targetType." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save admin review." },
      { status: 500 }
    );
  }
}
