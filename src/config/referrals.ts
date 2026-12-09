/**
 * DreamX Referral, Scratch Rewards, Comeback Credit & Milestone Badge Config
 * Central source of truth for percentages, weighted odds, thresholds, and badge metadata.
 */

export const REFERRAL_CONFIG = {
  /** Verified/Advanced mentor brings a new user who books that same mentor (+5% bonus -> 85% total, 15% DreamX) */
  mentorDirectCommissionPct: 5,
  /** Verified/Advanced mentor refers a user who books a different mentor (2.5% finder fee, 17.5% DreamX) */
  mentorCrossCommissionPct: 2.5,
  /** Minimum booking value in paise eligible for referral discount / comeback credit / rewards */
  minOrderPaise: 49900, // ₹499
  /** Attribution cookie / signup conversion window */
  attributionWindowDays: 30,
  /** Student wallet credit expiry (genuine loss-aversion window) */
  walletCreditExpiryDays: 60,
  /** Single non-stacking comeback credit for 14d/30d inactive students */
  comebackInactivityDays: 14,
  comebackCreditPaise: 4000, // ₹40
  comebackExpiryDays: 7,
  /** 5-Referral Milestone Ambassador Bonus */
  ambassadorMilestoneCount: 5,
  ambassadorBonusPaise: 59900, // ₹599 credit / S01 equivalent
} as const;

export const STUDENT_SCRATCH_ODDS: ReadonlyArray<{
  amountPaise: number;
  label: string;
  weightPct: number;
}> = [
  { amountPaise: 1000, label: "₹10", weightPct: 25 },
  { amountPaise: 1500, label: "₹15", weightPct: 35 },
  { amountPaise: 2500, label: "₹25", weightPct: 30 },
  { amountPaise: 5000, label: "₹50", weightPct: 8 },
  { amountPaise: 10000, label: "₹100", weightPct: 2 },
] as const;

export const TRANSPARENT_SPLIT_INFO = {
  mentorSharePct: 80,
  platformSharePct: 20,
  gatewayEstimatePct: 2.4,
  platformGstNote: "Includes 18% GST on DreamX's platform fee",
  slaAndEscrowNote: "Escrow refund protection, 48h report SLA & mentor verification",
} as const;

export interface BadgeCatalogMeta {
  code: string;
  role: "mentor" | "student";
  title: string;
  description: string;
  xpPoints: number;
  perkLabel: string;
  posterTemplate: "milestone" | "testimonial" | "readiness" | "invite";
  accentHex: string;
}

export const BADGE_CATALOG: BadgeCatalogMeta[] = [
  {
    code: "M_FIRST_SPARK",
    role: "mentor",
    title: "First Spark",
    description: "Completed your 1st verified 1:1 mentorship session.",
    xpPoints: 100,
    perkLabel: "Unlocks Founding Mentor Story Poster",
    posterTemplate: "milestone",
    accentHex: "#6366F1",
  },
  {
    code: "M_SLA_GUARDIAN",
    role: "mentor",
    title: "SLA Guardian",
    description: "Delivered 5+ structured session reports on time within 48h.",
    xpPoints: 250,
    perkLabel: "On-Time SLA Spotlight Card",
    posterTemplate: "milestone",
    accentHex: "#10B981",
  },
  {
    code: "M_CROWD_FAV",
    role: "mentor",
    title: "Crowd Favorite",
    description: "Earned 5+ verified reviews with >= 4.7★ average rating.",
    xpPoints: 300,
    perkLabel: "Featured 5★ Testimonial Card",
    posterTemplate: "testimonial",
    accentHex: "#F59E0B",
  },
  {
    code: "M_RISING_GUIDE",
    role: "mentor",
    title: "Rising Guide",
    description: "Completed 10+ verified sessions on DreamX.",
    xpPoints: 500,
    perkLabel: "Top-10 Milestone Card + Boost",
    posterTemplate: "milestone",
    accentHex: "#8B5CF6",
  },
  {
    code: "M_LEVEL2_MASTER",
    role: "mentor",
    title: "DreamX Level 2",
    description: "Unlocked Level-2 Advanced status (25+ sessions & 4.5★+).",
    xpPoints: 1200,
    perkLabel: "Gold Level-2 Poster + Custom Pricing",
    posterTemplate: "milestone",
    accentHex: "#EAB308",
  },
  {
    code: "M_GROWTH_CATALYST",
    role: "mentor",
    title: "Growth Catalyst",
    description: "Referred 3+ new bookings via your referral link or poster.",
    xpPoints: 400,
    perkLabel: "5% Direct / 2.5% Cross Commission Unlocked",
    posterTemplate: "invite",
    accentHex: "#EC4899",
  },
  {
    code: "S_DAY_ONE",
    role: "student",
    title: "Day One Builder",
    description: "Completed onboarding and finished your 1st mentor session.",
    xpPoints: 100,
    perkLabel: "Shareable Career Journey Card",
    posterTemplate: "invite",
    accentHex: "#6366F1",
  },
  {
    code: "S_STREAK_3",
    role: "student",
    title: "Consistency Streak",
    description: "Completed 3+ verified 1:1 mentorship sessions.",
    xpPoints: 300,
    perkLabel: "Career Momentum Badge",
    posterTemplate: "invite",
    accentHex: "#10B981",
  },
  {
    code: "S_READINESS_PRO",
    role: "student",
    title: "Readiness Certified",
    description: "Achieved >= 4.0/5 verified 8D Career Readiness rating.",
    xpPoints: 400,
    perkLabel: "8D Readiness Spotify Scorecard",
    posterTemplate: "readiness",
    accentHex: "#3B82F6",
  },
  {
    code: "S_FIRST_REFERRAL",
    role: "student",
    title: "DreamX Connector",
    description: "1st referred friend completed a DreamX session.",
    xpPoints: 250,
    perkLabel: "Unlocks ₹10–₹100 Scratch Card",
    posterTemplate: "invite",
    accentHex: "#8B5CF6",
  },
  {
    code: "S_CAMPUS_AMBASSADOR",
    role: "student",
    title: "DreamX Ambassador",
    description: "5+ referred friends completed verified DreamX sessions.",
    xpPoints: 1000,
    perkLabel: "₹599 Session Voucher Credit",
    posterTemplate: "invite",
    accentHex: "#F59E0B",
  },
];
