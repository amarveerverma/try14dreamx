/**
 * DreamX Canonical Commercial & Payout Rules
 * Authoritative configuration for platform commission, mentor net share,
 * and candidate discount non-dilution protection.
 */

export const PLATFORM_COMMISSION_PERCENT = 20;
export const MENTOR_PAYOUT_PERCENT = 80;

export const PLATFORM_COMMISSION_RATE = PLATFORM_COMMISSION_PERCENT / 100;
export const MENTOR_PAYOUT_RATE = MENTOR_PAYOUT_PERCENT / 100;

export const PLATFORM_ABSORBS_CANDIDATE_DISCOUNTS = true;
export const REPORT_DELIVERABLE_SLA_HOURS = 48;

export const PLATFORM_DEFAULT_CURRENCY = "INR" as const;
export const PLATFORM_DEFAULT_TIMEZONE = "Asia/Kolkata" as const;

export interface CommercialSplitPaise {
  listPricePaise: number;
  platformFeePaise: number;
  mentorNetPaise: number;
}

/**
 * Computes exact integer paise commercial split anchored strictly to the
 * approved service list price so DreamX absorbs any Pro/Elite/Bundle discount.
 */
export function calculateApprovedCommercialSplit(listPricePaise: number): CommercialSplitPaise {
  if (!Number.isFinite(listPricePaise) || listPricePaise < 0) {
    throw new Error(`Invalid listPricePaise: ${listPricePaise}`);
  }
  const safeList = Math.round(listPricePaise);
  const mentorNetPaise = Math.round(safeList * MENTOR_PAYOUT_RATE);
  const platformFeePaise = safeList - mentorNetPaise;
  return {
    listPricePaise: safeList,
    platformFeePaise,
    mentorNetPaise,
  };
}
