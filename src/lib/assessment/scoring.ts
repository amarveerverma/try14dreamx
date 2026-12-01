import {
  AI_EVALUATOR_WEIGHTS,
  AI_QUALIFICATION_THRESHOLDS,
} from "@/config/qualification";
import type { ServiceCode } from "@/lib/supabase/types";

export const MIN_COMPETENCY_DIMENSION_GATE = 2.5;

export interface QuestionEvaluationScores {
  questionId: string;
  questionOrder: number;
  challengerScore: number; // 0 to 5
  coachingScore: number; // 0 to 5
  alignmentScore: number; // 0 to 5
  criticalGatePassed: boolean;
  criticalFailureReason?: string;
  challengerFeedback?: string;
  coachingFeedback?: string;
  alignmentFeedback?: string;
  strengths?: string[];
  improvements?: string[];
  followUpQuestion?: string | null;
  competencyScores?: Record<string, number>;
}

export interface DeterministicAssessmentOutcome {
  serviceCode: ServiceCode;
  challengerScore: number;
  coachingScore: number;
  alignmentScore: number;
  totalScore: number;
  criticalGatesPassed: boolean;
  status: "passed" | "review_required" | "failed";
  retakeCooldownDays: number;
  feedback: {
    challengerFeedback: string;
    coachingFeedback: string;
    alignmentFeedback: string;
    overallSummary: string;
    strengths: string[];
    improvements: string[];
    criticalGateFailures: string[];
  };
}

function clampFive(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(5, Math.round(value * 100) / 100));
}

/**
 * Pure deterministic aggregator for DreamX AI Service Qualification.
 * Separates rubric aggregation and critical gates from untrusted LLM prose.
 */
export function computeDeterministicAssessmentResult(
  serviceCode: ServiceCode,
  serviceTitle: string,
  items: QuestionEvaluationScores[]
): DeterministicAssessmentOutcome {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("At least one evaluated scenario response is required.");
  }

  let challengerSum = 0;
  let coachingSum = 0;
  let alignmentSum = 0;
  let allGatesPassed = true;
  const criticalGateFailures: string[] = [];
  const strengths: string[] = [];
  const improvements: string[] = [];

  for (const q of items) {
    const c = clampFive(q.challengerScore);
    const co = clampFive(q.coachingScore);
    const al = clampFive(q.alignmentScore);
    challengerSum += c;
    coachingSum += co;
    alignmentSum += al;

    if (!q.criticalGatePassed) {
      allGatesPassed = false;
      criticalGateFailures.push(
        q.criticalFailureReason ||
          `Scenario ${q.questionOrder}: Critical competency gate not satisfied.`
      );
    }

    if (Array.isArray(q.strengths)) {
      strengths.push(...q.strengths);
    }
    if (Array.isArray(q.improvements)) {
      improvements.push(...q.improvements);
    }
  }

  const count = items.length;
  const avgChallenger = Math.round((challengerSum / count) * 10) / 10;
  const avgCoaching = Math.round((coachingSum / count) * 10) / 10;
  const avgAlignment = Math.round((alignmentSum / count) * 10) / 10;

  if (
    avgChallenger < MIN_COMPETENCY_DIMENSION_GATE ||
    avgCoaching < MIN_COMPETENCY_DIMENSION_GATE ||
    avgAlignment < MIN_COMPETENCY_DIMENSION_GATE
  ) {
    allGatesPassed = false;
    criticalGateFailures.push(
      `Minimum competency floor (${MIN_COMPETENCY_DIMENSION_GATE}/5.0) breached on one or more evaluator pillars.`
    );
  }

  const weighted =
    (avgChallenger / 5) * AI_EVALUATOR_WEIGHTS.challenger +
    (avgCoaching / 5) * AI_EVALUATOR_WEIGHTS.coaching +
    (avgAlignment / 5) * AI_EVALUATOR_WEIGHTS.alignment;

  const totalScore = Math.max(0, Math.min(100, Math.round(weighted * 100 * 10) / 10));

  let status: "passed" | "review_required" | "failed" = "failed";
  if (totalScore >= AI_QUALIFICATION_THRESHOLDS.autoApproveScore && allGatesPassed) {
    status = "passed";
  } else if (
    (totalScore >= AI_QUALIFICATION_THRESHOLDS.humanReviewMinScore &&
      allGatesPassed) ||
    (totalScore >= AI_QUALIFICATION_THRESHOLDS.autoApproveScore && !allGatesPassed)
  ) {
    // High overall score with a critical gate flag routes to Trust Desk human verification rather than silent pass or fail
    status = "review_required";
  } else {
    status = "failed";
  }

  const dedupStrengths = Array.from(new Set(strengths)).slice(0, 6);
  const dedupImprovements = Array.from(new Set(improvements)).slice(0, 6);

  return {
    serviceCode,
    challengerScore: avgChallenger,
    coachingScore: avgCoaching,
    alignmentScore: avgAlignment,
    totalScore,
    criticalGatesPassed: allGatesPassed,
    status,
    retakeCooldownDays: AI_QUALIFICATION_THRESHOLDS.retakeCooldownDays,
    feedback: {
      challengerFeedback:
        items.find((i) => i.challengerFeedback)?.challengerFeedback ||
        `Technical & diagnostic rigor scored ${avgChallenger.toFixed(1)}/5.0.`,
      coachingFeedback:
        items.find((i) => i.coachingFeedback)?.coachingFeedback ||
        `Coaching empathy & actionable clarity scored ${avgCoaching.toFixed(1)}/5.0.`,
      alignmentFeedback:
        items.find((i) => i.alignmentFeedback)?.alignmentFeedback ||
        `Hiring-bar alignment scored ${avgAlignment.toFixed(1)}/5.0.`,
      overallSummary:
        status === "passed"
          ? `Qualified (${totalScore}/100). All critical competency gates passed for ${serviceTitle}.`
          : status === "review_required"
          ? `Routed for Trust Desk review (${totalScore}/100). A reviewer will audit your transcript and critical gate flags.`
          : `Not yet qualified (${totalScore}/100). Review the competency feedback below. Retakes unlock after ${AI_QUALIFICATION_THRESHOLDS.retakeCooldownDays} days (or appeal if warranted).`,
      strengths: dedupStrengths,
      improvements: dedupImprovements,
      criticalGateFailures,
    },
  };
}
