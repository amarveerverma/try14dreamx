import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import type { Database, Json } from "@/lib/supabase/types";

type CandidateSegment = Database["public"]["Enums"]["candidate_segment"];

const SEGMENT_WEIGHTS: Record<CandidateSegment, Record<string, number>> = {
  student: {
    "1": 15, "2": 10, "3": 15, "4": 10, "5": 20, "6": 15, "7": 10, "8": 5,
  },
  fresh_graduate: {
    "1": 15, "2": 10, "3": 15, "4": 10, "5": 20, "6": 15, "7": 10, "8": 5,
  },
  early_career: {
    "1": 15, "2": 15, "3": 15, "4": 10, "5": 15, "6": 10, "7": 10, "8": 10,
  },
  career_switcher: {
    "1": 15, "2": 15, "3": 10, "4": 15, "5": 15, "6": 10, "7": 15, "8": 5,
  },
};

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as {
      segment?: CandidateSegment;
      dimensionScores?: Record<string, number | null>;
      portfolioNotApplicable?: boolean;
      evidenceNotes?: Record<string, string>;
      triggerNote?: string;
    };

    const segment: CandidateSegment =
      body.segment === "student" ||
      body.segment === "fresh_graduate" ||
      body.segment === "career_switcher" ||
      body.segment === "early_career"
        ? body.segment
        : "early_career";

    const rawScores = body.dimensionScores || {};
    const weights = SEGMENT_WEIGHTS[segment];
    const portfolioNA = Boolean(body.portfolioNotApplicable);

    let totalWeight = 0;
    let weightedSum = 0;
    let assessedCount = 0;
    let applicableCount = 0;
    const sanitizedScores: Record<string, number> = {};

    for (let i = 1; i <= 8; i++) {
      const k = String(i);
      if (i === 3 && portfolioNA) continue;
      applicableCount++;
      const val = rawScores[k];
      if (typeof val === "number" && Number.isFinite(val) && val >= 1 && val <= 5) {
        const clamped = Math.round(val);
        const w = weights[k] || 12.5;
        totalWeight += w;
        weightedSum += (clamped / 5) * w;
        assessedCount++;
        sanitizedScores[k] = clamped;
      }
    }

    if (assessedCount === 0) {
      return NextResponse.json(
        { error: "Please rate at least one readiness dimension (1–5) to record an assessment." },
        { status: 400 }
      );
    }

    const overallScore =
      totalWeight > 0 ? Math.min(100, Math.round((weightedSum / totalWeight) * 100)) : 0;

    const { data: inserted, error } = await auth.supabase
      .from("readiness_assessments")
      .insert({
        user_id: auth.user.id,
        segment,
        overall_score: overallScore,
        evidence_coverage: assessedCount,
        dimension_scores: {
          ...sanitizedScores,
          _notes: body.evidenceNotes || {},
          _portfolioNA: portfolioNA,
          _triggerNote: body.triggerNote || "Student 8-Dimension Self-Assessment",
        } as NonNullable<Json>,
        is_private: true,
        rubric_version: "v3.0",
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await auth.supabase.from("career_journey_events").insert({
      user_id: auth.user.id,
      title: `Readiness Assessment Snapshot (${overallScore}/100)`,
      description: `Completed ${assessedCount}/${applicableCount} dimensions on Career Readiness matrix.`,
      category: "readiness_assessment",
      metadata: { assessment_id: inserted.id, overall_score: overallScore, assessed_count: assessedCount },
    });

    return NextResponse.json({
      success: true,
      assessment: inserted,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save readiness assessment." },
      { status: 500 }
    );
  }
}
