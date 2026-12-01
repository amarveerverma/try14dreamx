import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import { SERVICE_BLUEPRINTS } from "@/lib/assessment/engine";
import {
  evaluateAssessmentWithGemini,
  generateAdaptiveFollowUp,
  GeminiUnavailableError,
} from "@/lib/assessment/gemini-evaluator";
import type { Json, ServiceCode } from "@/lib/supabase/types";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const serviceCode = searchParams.get("serviceCode") as ServiceCode | null;

    let assessQuery = auth.supabase
      .from("mentor_service_assessments")
      .select("*")
      .eq("mentor_id", auth.user.id)
      .order("created_at", { ascending: false });

    if (serviceCode) {
      assessQuery = assessQuery.eq("service_code", serviceCode);
    }

    let appealQuery = auth.supabase
      .from("assessment_appeals")
      .select("*")
      .eq("mentor_id", auth.user.id)
      .order("created_at", { ascending: false });

    if (serviceCode) {
      appealQuery = appealQuery.eq("service_code", serviceCode);
    }

    const [
      { data: assessments, error: assessErr },
      { data: appeals },
      { data: approvals },
    ] = await Promise.all([
      assessQuery,
      appealQuery,
      auth.supabase
        .from("mentor_service_approvals")
        .select("*")
        .eq("mentor_id", auth.user.id),
    ]);

    if (assessErr) {
      return NextResponse.json({ error: assessErr.message }, { status: 400 });
    }

    const latestForService = serviceCode
      ? (assessments || [])[0] || null
      : null;
    const isCooldownActive = Boolean(
      latestForService &&
        latestForService.status === "failed" &&
        latestForService.next_eligible_retake_at &&
        new Date(latestForService.next_eligible_retake_at).getTime() > Date.now()
    );

    return NextResponse.json({
      success: true,
      assessments: assessments || [],
      appeals: appeals || [],
      approvals: approvals || [],
      cooldownActive: isCooldownActive,
      nextEligibleRetakeAt: latestForService?.next_eligible_retake_at || null,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load assessments.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const action = String(body?.action || "submit");
    const serviceCode = String(body?.serviceCode || "") as ServiceCode;

    if (!serviceCode || !SERVICE_BLUEPRINTS[serviceCode]) {
      return NextResponse.json(
        { error: `Invalid or missing serviceCode: ${serviceCode}` },
        { status: 400 }
      );
    }

    const blueprint = SERVICE_BLUEPRINTS[serviceCode];

    // 1. Optional AI Follow-Up Probe for a scenario
    if (action === "follow_up") {
      const questionId = String(body?.questionId || "");
      const responseText = String(body?.responseText || "");
      if (!questionId || responseText.trim().split(/\s+/).length < 8) {
        return NextResponse.json(
          { error: "Provide at least 8 words before requesting an AI follow-up probe." },
          { status: 400 }
        );
      }

      try {
        const probe = await generateAdaptiveFollowUp(
          blueprint,
          questionId,
          responseText
        );
        return NextResponse.json({
          success: true,
          followUpQuestion: probe.followUpQuestion,
          modelUsed: probe.modelUsed,
        });
      } catch (err: unknown) {
        if (err instanceof GeminiUnavailableError) {
          return NextResponse.json(
            { error: err.message, transient: true },
            { status: err.statusCode }
          );
        }
        throw err;
      }
    }

    // 2. Submit Qualification Appeal
    if (action === "appeal") {
      const assessmentId = String(body?.assessmentId || "");
      const reason = String(body?.reason || "").trim();
      const supportingNotes = body?.supportingNotes
        ? String(body.supportingNotes).trim()
        : null;

      if (!assessmentId || reason.length < 15) {
        return NextResponse.json(
          { error: "Provide an assessmentId and detailed appeal reason (min 15 characters)." },
          { status: 400 }
        );
      }

      const { data: appeal, error: appealErr } = await auth.supabase
        .from("assessment_appeals")
        .insert({
          assessment_id: assessmentId,
          mentor_id: auth.user.id,
          service_code: serviceCode,
          reason,
          supporting_notes: supportingNotes,
          status: "pending",
        })
        .select("*")
        .single();

      if (appealErr) {
        return NextResponse.json({ error: appealErr.message }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        appeal,
        message: "Appeal submitted to the Trust & Qualification Desk.",
      });
    }

    // 3. Final Qualification Submission
    const transcripts = Array.isArray(body?.transcripts) ? body.transcripts : [];
    if (transcripts.length < blueprint.questions.length) {
      return NextResponse.json(
        { error: `All ${blueprint.questions.length} scenario answers are required.` },
        { status: 400 }
      );
    }

    // Enforce 7-day retake cooldown unless overridden or passed
    const { data: priorAttempts } = await auth.supabase
      .from("mentor_service_assessments")
      .select("id, status, next_eligible_retake_at")
      .eq("mentor_id", auth.user.id)
      .eq("service_code", serviceCode)
      .order("attempt_number", { ascending: false })
      .limit(1);

    const latest = (priorAttempts || [])[0];
    if (
      latest &&
      latest.status === "failed" &&
      latest.next_eligible_retake_at &&
      new Date(latest.next_eligible_retake_at).getTime() > Date.now()
    ) {
      return NextResponse.json(
        {
          error: `7-day retake cooldown is active until ${new Date(
            latest.next_eligible_retake_at
          ).toLocaleDateString("en-IN")}. You may submit an appeal for manual override.`,
          cooldownActive: true,
          nextEligibleRetakeAt: latest.next_eligible_retake_at,
        },
        { status: 429 }
      );
    }

    const allowManualFallback = body?.allowManualReviewFallback === true;

    let evaluation;
    let perQuestionPayload: Json = [];
    let evaluationSource = "gemini";

    try {
      const llmRes = await evaluateAssessmentWithGemini(
        serviceCode,
        blueprint,
        transcripts
      );
      evaluation = llmRes.outcome;
      perQuestionPayload = llmRes.perQuestionEval.map((q) => ({
        questionKey: q.questionId,
        questionOrder: q.questionOrder,
        challengerScore: q.challengerScore,
        coachingScore: q.coachingScore,
        alignmentScore: q.alignmentScore,
        criticalGatePassed: q.criticalGatePassed,
        followUpQuestion: q.followUpQuestion || null,
        modelName: llmRes.modelUsed,
      })) as unknown as Json;
      evaluationSource = `gemini:${llmRes.modelUsed}`;
    } catch (err: unknown) {
      if (err instanceof GeminiUnavailableError && allowManualFallback) {
        evaluationSource = "manual_review_fallback";
        evaluation = {
          serviceCode,
          challengerScore: 0,
          coachingScore: 0,
          alignmentScore: 0,
          totalScore: 0,
          criticalGatesPassed: false,
          status: "review_required" as const,
          retakeCooldownDays: 7,
          feedback: {
            challengerFeedback:
              "Submitted directly to Trust Desk manual review while AI evaluator was unavailable.",
            coachingFeedback: "Pending human Trust Desk evaluation.",
            alignmentFeedback: "Pending human Trust Desk evaluation.",
            overallSummary:
              "Your qualification transcript has been safely preserved and queued for manual Trust Desk review (no automated score fabricated).",
            strengths: [],
            improvements: [],
            criticalGateFailures: [],
          },
        };
      } else if (err instanceof GeminiUnavailableError) {
        return NextResponse.json(
          {
            error: err.message,
            canSubmitForManualReview: true,
          },
          { status: err.statusCode }
        );
      } else {
        throw err;
      }
    }

    const { data: rpcRes, error: rpcErr } = await auth.supabase.rpc(
      "record_service_assessment_result",
      {
        p_mentor_id: auth.user.id,
        p_service_code: serviceCode,
        p_status: evaluation.status,
        p_total_score: evaluation.totalScore,
        p_challenger_score: evaluation.challengerScore,
        p_coaching_score: evaluation.coachingScore,
        p_alignment_score: evaluation.alignmentScore,
        p_critical_gates_passed: evaluation.criticalGatesPassed,
        p_evaluator_feedback: evaluation.feedback as unknown as Json,
        p_question_transcripts: transcripts as unknown as Json,
        p_follow_up_prompts: (body?.followUps || []) as Json,
        p_evaluation_source: evaluationSource,
        p_per_question_evals: perQuestionPayload,
      }
    );

    if (rpcErr) {
      return NextResponse.json({ error: rpcErr.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      serviceCode,
      serviceTitle: blueprint.serviceTitle,
      evaluation,
      record: rpcRes,
    });
  } catch (err: unknown) {
    console.error("Assessment route error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Assessment submission failed." },
      { status: 500 }
    );
  }
}
