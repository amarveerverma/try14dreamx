/**
 * DreamX Mentor Advancement & Standing Rules
 */

export const ADVANCEMENT_REQUIREMENTS = {
  requiredCompletedSessions: 25,
  requiredMinAvgRating: 4.5,
  requiredMinReviewsCount: 10,
  requiredMinOnTimeSlaRate: 95,
  requiredMaxNoShowRate: 5,
  requiredGoodStanding: true,
  maxActiveSeriousComplaints: 0,
} as const;

export const PUBLIC_MENTOR_DISPLAY_RULES = {
  minReviewsBeforeShowingRating: 5,
} as const;

export const CUSTOM_PRICING_BOUNDS = {
  minPricePaise: 29900, // ₹299
  maxPricePaise: 999900, // ₹9,999
} as const;

export type AccountStandingStatus =
  | "active"
  | "restricted"
  | "suspended"
  | "under_review";

export interface AdvancementMetricsInput {
  completedSessionsCount: number;
  averageRating: number;
  reviewCount: number;
  onTimeSlaRate: number;
  noShowRate: number;
  accountStatus: AccountStandingStatus;
  unresolvedSeriousComplaints: number;
}

export interface AdvancementEligibilityEvaluation {
  eligible: boolean;
  progressPct: number;
  checks: {
    sessionsMet: boolean;
    ratingMet: boolean;
    reviewsMet: boolean;
    slaMet: boolean;
    noShowMet: boolean;
    standingMet: boolean;
    complaintsMet: boolean;
  };
}

/**
 * Pure deterministic evaluator for Level 2 Advanced Mentor unlock eligibility.
 */
export function evaluateAdvancementEligibility(
  input: AdvancementMetricsInput
): AdvancementEligibilityEvaluation {
  const sessionsMet =
    input.completedSessionsCount >= ADVANCEMENT_REQUIREMENTS.requiredCompletedSessions;
  const ratingMet =
    input.reviewCount >= ADVANCEMENT_REQUIREMENTS.requiredMinReviewsCount
      ? input.averageRating >= ADVANCEMENT_REQUIREMENTS.requiredMinAvgRating
      : false;
  const reviewsMet =
    input.reviewCount >= ADVANCEMENT_REQUIREMENTS.requiredMinReviewsCount;
  const slaMet =
    input.onTimeSlaRate >= ADVANCEMENT_REQUIREMENTS.requiredMinOnTimeSlaRate;
  const noShowMet =
    input.noShowRate <= ADVANCEMENT_REQUIREMENTS.requiredMaxNoShowRate;
  const standingMet = input.accountStatus === "active";
  const complaintsMet =
    input.unresolvedSeriousComplaints <=
    ADVANCEMENT_REQUIREMENTS.maxActiveSeriousComplaints;

  const eligible =
    sessionsMet &&
    ratingMet &&
    reviewsMet &&
    slaMet &&
    noShowMet &&
    standingMet &&
    complaintsMet;

  const sessionRatio = Math.min(
    1,
    input.completedSessionsCount / ADVANCEMENT_REQUIREMENTS.requiredCompletedSessions
  );
  const progressPct = Math.round(sessionRatio * 100);

  return {
    eligible,
    progressPct,
    checks: {
      sessionsMet,
      ratingMet,
      reviewsMet,
      slaMet,
      noShowMet,
      standingMet,
      complaintsMet,
    },
  };
}
