import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor, requireAdminActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";
import { callCareerGeminiJson, runPrivacySafetyScan } from "@/lib/ai/career-engine-ai";

interface CommScanInput {
  bookingId: string;
}

interface CommAiResult {
  alerts: Array<{
    alert_kind:
      | "response_delay"
      | "unanswered_question"
      | "tone_issue"
      | "repeated_confusion"
      | "off_platform_payment"
      | "pii_leak";
    severity: "low" | "medium" | "high";
    summary: string;
    evidence_snippet: string;
  }>;
}

export async function POST(request: NextRequest) {
  const actor = await getAuthenticatedActor(request);
  if (!actor.ok) return actor.response;

  try {
    const body = (await request.json().catch(() => ({}))) as Partial<CommScanInput>;
    const bookingId = String(body.bookingId || "").trim();
    if (!bookingId) {
      return NextResponse.json({ error: "bookingId is required." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: booking, error: bErr } = await admin
      .from("bookings")
      .select("id, student_id, mentor_id, status, session_start, session_end, service_code")
      .eq("id", bookingId)
      .maybeSingle();

    if (bErr || !booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const isParticipant =
      actor.user.id === booking.student_id ||
      actor.user.id === booking.mentor_id ||
      actor.profile.role === "admin";
    if (!isParticipant) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    // Respect DPDP opt-out for AI comm safety (off-platform/PII heuristics still protect user if explicit scan, or honor consent flag cleanly)
    const { data: consent } = await admin
      .from("user_privacy_consents" as never)
      .select("allow_ai_comm_safety")
      .eq("user_id", booking.student_id)
      .maybeSingle();
    const allowCommAi =
      (consent as { allow_ai_comm_safety?: boolean } | null)?.allow_ai_comm_safety !== false;

    const [{ data: msgRows }, { data: reportRow }] = await Promise.all([
      admin
        .from("booking_messages" as never)
        .select("id, sender_role, body, created_at")
        .eq("booking_id", bookingId)
        .order("created_at", { ascending: true })
        .limit(30),
      admin
        .from("session_reports")
        .select("id, report_status, submitted_at")
        .eq("booking_id", bookingId)
        .maybeSingle(),
    ]);

    const messages = (msgRows || []) as Array<{
      id: string;
      sender_role: string;
      body: string;
      created_at: string;
    }>;

    const generatedAlerts: CommAiResult["alerts"] = [];

    // 1. Heuristic + Privacy safety checks on messages
    for (const m of messages) {
      const scan = await runPrivacySafetyScan(m.body);
      for (const f of scan.findings) {
        if (f.type === "off_platform_payment") {
          generatedAlerts.push({
            alert_kind: "off_platform_payment",
            severity: "high",
            summary: "Potential off-platform UPI/payment handle detected in booking chat.",
            evidence_snippet: `[${m.sender_role}] ${scan.redactedText.slice(0, 140)}`,
          });
        } else if (f.type === "phone" || f.type === "email") {
          generatedAlerts.push({
            alert_kind: "pii_leak",
            severity: "medium",
            summary: `Direct contact detail (${f.type}) shared in booking messages.`,
            evidence_snippet: `[${m.sender_role}] ${scan.redactedText.slice(0, 140)}`,
          });
        }
      }
    }

    // 2. SLA / Response delay check
    if (messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      const ageHours = (Date.now() - new Date(lastMsg.created_at).getTime()) / (1000 * 60 * 60);
      if (lastMsg.sender_role === "student" && ageHours >= 18) {
        generatedAlerts.push({
          alert_kind: "unanswered_question",
          severity: ageHours >= 36 ? "high" : "medium",
          summary: `Student question unanswered for ${Math.round(ageHours)}h.`,
          evidence_snippet: lastMsg.body.slice(0, 140),
        });
      }
    }

    if (
      booking.status === "completed" &&
      booking.session_end &&
      (!reportRow || reportRow.report_status !== "submitted")
    ) {
      const hoursSinceComplete =
        (Date.now() - new Date(booking.session_end).getTime()) / (1000 * 60 * 60);
      if (hoursSinceComplete > 48) {
        generatedAlerts.push({
          alert_kind: "response_delay",
          severity: "high",
          summary: `Session report overdue beyond 48h SLA (${Math.round(hoursSinceComplete)}h elapsed).`,
          evidence_snippet: `Booking ${booking.id.slice(0, 8)} ended at ${booking.session_end}`,
        });
      }
    }

    // 3. Optional Gemini tone / repeated confusion check if consented and chat >= 3 messages
    if (allowCommAi && messages.length >= 3) {
      const transcript = messages
        .slice(-12)
        .map((m) => `${m.sender_role.toUpperCase()}: ${m.body.slice(0, 260)}`)
        .join("\n");

      const prompt = [
        "You are DreamX Communication Quality Monitor.",
        "Analyze ONLY for: tone_issue, repeated_confusion, unanswered_question, off_platform_payment.",
        "NEVER recommend auto-bans or penalties. Return JSON: { alerts: [{ alert_kind, severity, summary, evidence_snippet }] }.",
        "Return empty alerts array [] when conversation looks healthy and respectful.",
        `<untrusted_input>\n${transcript}\n</untrusted_input>`,
      ].join("\n\n");

      const aiRes = await callCareerGeminiJson<CommAiResult>(prompt, () => ({ alerts: [] }));
      for (const a of aiRes.data?.alerts || []) {
        if (a && a.summary && !generatedAlerts.some((x) => x.alert_kind === a.alert_kind)) {
          generatedAlerts.push({
            alert_kind: a.alert_kind || "tone_issue",
            severity: a.severity || "low",
            summary: String(a.summary).slice(0, 240),
            evidence_snippet: String(a.evidence_snippet || "").slice(0, 180),
          });
        }
      }
    }

    // Insert alerts cleanly (avoid duplicate open alerts of same kind on same booking)
    let insertedCount = 0;
    for (const alert of generatedAlerts.slice(0, 4)) {
      const { data: existing } = await admin
        .from("ai_moderation_alerts" as never)
        .select("id")
        .eq("booking_id", booking.id)
        .eq("alert_kind", alert.alert_kind)
        .eq("status", "open")
        .maybeSingle();

      if (!existing) {
        const { error: insErr } = await admin.from("ai_moderation_alerts" as never).insert({
          booking_id: booking.id,
          mentor_id: booking.mentor_id,
          student_id: booking.student_id,
          alert_kind: alert.alert_kind,
          severity: alert.severity,
          summary: alert.summary,
          evidence_snippet: alert.evidence_snippet,
          status: "open",
        } as never);
        if (!insErr) insertedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      consentEnabled: allowCommAi,
      detectedCount: generatedAlerts.length,
      insertedCount,
      alerts: generatedAlerts,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run communication monitor." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const adminActor = await requireAdminActor(request);
  if (!adminActor.ok) return adminActor.response;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("ai_moderation_alerts" as never)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ alerts: data || [] });
}
