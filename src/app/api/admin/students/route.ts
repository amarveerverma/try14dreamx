import { NextRequest, NextResponse } from "next/server";
import { requireAdminActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";
import type { Json } from "@/lib/supabase/types";

export async function GET(request: NextRequest) {
  const actor = await requireAdminActor(request);
  if (!actor.ok) return actor.response;

  try {
    const admin = createAdminClient();
    const [profilesRes, spRes, readinessRes, membershipsRes, bookingsRes, consentsRes] =
      await Promise.all([
        admin
          .from("profiles")
          .select("id, full_name, email, role, segment, account_status, created_at")
          .eq("role", "student")
          .order("created_at", { ascending: false })
          .limit(60),
        admin
          .from("student_profiles")
          .select("id, college_or_company, target_role, target_domain, portfolio_not_applicable"),
        admin
          .from("readiness_assessments")
          .select("user_id, overall_score, evidence_coverage, created_at")
          .order("created_at", { ascending: false }),
        admin
          .from("user_subscriptions")
          .select("user_id, plan, status"),
        admin
          .from("bookings")
          .select("student_id"),
        admin
          .from("user_privacy_consents" as never)
          .select("user_id, allow_ai_career_assistant, allow_ai_comm_safety, retention_days"),
      ]);

    const spMap = new Map((spRes.data || []).map((s) => [s.id, s]));
    const latestScoreMap = new Map<string, { score: number; coverage: number }>();
    for (const r of readinessRes.data || []) {
      if (!latestScoreMap.has(r.user_id)) {
        latestScoreMap.set(r.user_id, {
          score: Number(r.overall_score || 0),
          coverage: Number(r.evidence_coverage || 0),
        });
      }
    }
    const memMap = new Map((membershipsRes.data || []).map((m) => [m.user_id, m]));
    const bookingCountMap = new Map<string, number>();
    for (const b of bookingsRes.data || []) {
      bookingCountMap.set(b.student_id, (bookingCountMap.get(b.student_id) || 0) + 1);
    }
    const consentMap = new Map(
      ((consentsRes.data || []) as Array<{
        user_id: string;
        allow_ai_career_assistant?: boolean;
        retention_days?: number;
      }>).map((c) => [c.user_id, c])
    );

    const students = (profilesRes.data || []).map((p) => {
      const sp = spMap.get(p.id);
      const rd = latestScoreMap.get(p.id);
      const mem = memMap.get(p.id);
      const consent = consentMap.get(p.id);
      return {
        id: p.id,
        shortId: `STU-${p.id.slice(0, 4).toUpperCase()}`,
        fullName: p.full_name || "DreamX Candidate",
        email: p.email,
        collegeOrCompany: sp?.college_or_company || "Tech Candidate",
        targetRole: sp?.target_role || "Software Engineering",
        segment: p.segment || "early_career",
        membershipPlan: mem?.plan || "free",
        membershipStatus: mem?.status || "active",
        bookingsCount: bookingCountMap.get(p.id) || 0,
        readinessScore: rd?.score ?? 0,
        readinessCoverage: rd?.coverage ?? 0,
        accountStatus: p.account_status || "active",
        aiOptIn: consent ? consent.allow_ai_career_assistant !== false : true,
        retentionDays: consent?.retention_days ?? 180,
      };
    });

    return NextResponse.json({ students });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load students ledger." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const actor = await requireAdminActor(request);
  if (!actor.ok) return actor.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      studentId?: string;
      segment?: string;
      reason?: string;
    };
    const studentId = String(body.studentId || "").trim();
    const segment = String(body.segment || "").trim();
    const reason = String(body.reason || "").trim();

    if (!studentId || !segment) {
      return NextResponse.json({ error: "studentId and segment are required." }, { status: 400 });
    }
    if (reason.length < 6) {
      return NextResponse.json(
        { error: "Written reason code/note (min 6 chars) is required under PRD §15.2." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from("profiles")
      .update({ segment: segment as never })
      .eq("id", studentId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await admin.from("audit_logs").insert({
      actor_id: actor.user.id,
      action: "ADMIN_STUDENT_SEGMENT_UPDATE",
      target_type: "profile",
      target_id: studentId,
      reason_code: reason.toUpperCase().slice(0, 64),
      metadata: { segment, reason, actor_role: "admin" } as Json,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update student." },
      { status: 500 }
    );
  }
}
