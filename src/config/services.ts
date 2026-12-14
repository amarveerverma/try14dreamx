/**
 * DreamX Canonical Service Catalog Configuration
 * Maps MVP selectable mentor services vs Phase-2 / student legacy SKUs
 * while keeping exact pricing & code compatibility with `public.services`.
 */

import type { ServiceCode } from "@/lib/supabase/types";
import { calculateApprovedCommercialSplit } from "./commission";

export interface CanonicalServiceDefinition {
  code: ServiceCode;
  slug: string;
  title: string;
  mvpDisplayTitle: string;
  category: "Resume & Profile" | "Interview Prep" | "Career Strategy";
  format: "Async Video & PDF" | "1:1 Live Simulation" | "1:1 Live Consultation";
  durationMinutes: number;
  listPricePaise: number;
  deliverable: string;
  shortDescription: string;
  isMvpActive: boolean;
  isSelectableForMentors: boolean;
}

export const MVP_SELECTABLE_SERVICE_CODES: readonly ServiceCode[] = [
  "A01",
  "A02",
  "A03",
  "A04",
  "S02",
  "S05",
  "S06",
  "S07",
  "S08",
  "S09",
  "S10",
] as const;

export const CANONICAL_SERVICES: Record<ServiceCode, CanonicalServiceDefinition> = {
  S01: {
    code: "S01",
    slug: "s01-resume-review",
    title: "Resume Line-by-Line Teardown",
    mvpDisplayTitle: "Resume Review",
    category: "Resume & Profile",
    format: "Async Video & PDF",
    durationMinutes: 45,
    listPricePaise: 59900,
    deliverable: "Annotated PDF scorecard with quantified XYZ metrics & Loom teardown.",
    shortDescription: "Deep line-by-line rewrite, bullet transformation, and impact quantification.",
    isMvpActive: false,
    isSelectableForMentors: false,
  },
  S02: {
    code: "S02",
    slug: "s02-ats-optimization",
    title: "1:1 Live Resume & ATS Strategy Call",
    mvpDisplayTitle: "1:1 Live Resume & ATS",
    category: "Resume & Profile",
    format: "1:1 Live Consultation",
    durationMinutes: 45,
    listPricePaise: 59900,
    deliverable: "Live bullet rewrite summary + ATS gap matrix + structured post-session rubric report.",
    shortDescription: "Live 45-minute 1:1 Google Meet session covering resume structure, ATS keywords, and live bullet rewrites.",
    isMvpActive: true,
    isSelectableForMentors: true,
  },
  S03: {
    code: "S03",
    slug: "s03-linkedin-review",
    title: "LinkedIn Profile Optimization",
    mvpDisplayTitle: "LinkedIn Profile Review",
    category: "Resume & Profile",
    format: "Async Video & PDF",
    durationMinutes: 30,
    listPricePaise: 49900,
    deliverable: "Custom copywrite headline/about rewrite + recruiter searchability audit.",
    shortDescription: "Align your LinkedIn presence with inbound Tier-1 recruiter search algorithms.",
    isMvpActive: false,
    isSelectableForMentors: false,
  },
  S04: {
    code: "S04",
    slug: "s04-portfolio-review",
    title: "Portfolio & GitHub Teardown",
    mvpDisplayTitle: "Portfolio & GitHub Review",
    category: "Resume & Profile",
    format: "Async Video & PDF",
    durationMinutes: 45,
    listPricePaise: 59900,
    deliverable: "Repository architecture scorecard + README polish checklist.",
    shortDescription: "Code architecture critique and project presentation review.",
    isMvpActive: false,
    isSelectableForMentors: false,
  },
  S05: {
    code: "S05",
    slug: "s05-behavioral-mock",
    title: "Behavioral Mock (STAR Method)",
    mvpDisplayTitle: "Behavioral Mock Interview",
    category: "Interview Prep",
    format: "1:1 Live Simulation",
    durationMinutes: 60,
    listPricePaise: 79900,
    deliverable: "1:1 live simulation recording + STAR rubric scorecard + custom memo.",
    shortDescription: "High-stakes behavioral round simulation covering ownership & conflict.",
    isMvpActive: true,
    isSelectableForMentors: true,
  },
  S06: {
    code: "S06",
    slug: "s06-technical-mock",
    title: "System Design & DSA Technical Mock",
    mvpDisplayTitle: "Technical Mock Interview",
    category: "Interview Prep",
    format: "1:1 Live Simulation",
    durationMinutes: 60,
    listPricePaise: 149900,
    deliverable: "Live coding / HLD evaluation + dimension scorecard + targeted roadmap.",
    shortDescription: "Clinical DSA & distributed systems round modeled on Tier-1 L4-L6 loops.",
    isMvpActive: true,
    isSelectableForMentors: true,
  },
  S07: {
    code: "S07",
    slug: "s07-hiring-manager-mock",
    title: "Hiring Manager Bar-Raiser Mock",
    mvpDisplayTitle: "Hiring Manager Mock",
    category: "Interview Prep",
    format: "1:1 Live Simulation",
    durationMinutes: 60,
    listPricePaise: 129900,
    deliverable: "Executive bar-raiser evaluation + strategic ownership analysis.",
    shortDescription: "Executive bar-raiser round simulation for product sense & leadership.",
    isMvpActive: true,
    isSelectableForMentors: true,
  },
  S08: {
    code: "S08",
    slug: "s08-salary-negotiation",
    title: "Offer & Salary Negotiation Advisory",
    mvpDisplayTitle: "Salary Negotiation Advisory",
    category: "Career Strategy",
    format: "1:1 Live Consultation",
    durationMinutes: 45,
    listPricePaise: 99900,
    deliverable: "Counter-offer script + total compensation comparison calculator.",
    shortDescription: "Tactical coaching on competing offers, bands, and equity vesting.",
    isMvpActive: true,
    isSelectableForMentors: true,
  },
  S09: {
    code: "S09",
    slug: "s09-career-pivot-strategy",
    title: "Career Roadmap & Domain Transition Session",
    mvpDisplayTitle: "Career Roadmap Session",
    category: "Career Strategy",
    format: "1:1 Live Consultation",
    durationMinutes: 60,
    listPricePaise: 89900,
    deliverable: "90-day career milestone roadmap + skill gap matrix + project plan.",
    shortDescription: "Structured milestone roadmap for pivots, level-ups, and target transitions.",
    isMvpActive: true,
    isSelectableForMentors: true,
  },
  S10: {
    code: "S10",
    slug: "s10-promotion-roadmap",
    title: "Promotion & Performance Review Strategy",
    mvpDisplayTitle: "Promotion Strategy",
    category: "Career Strategy",
    format: "1:1 Live Consultation",
    durationMinutes: 45,
    listPricePaise: 79900,
    deliverable: "Promotion packet template + stakeholder influence & OKR alignment plan.",
    shortDescription: "Tactical plan for next promotion cycle with documented scope.",
    isMvpActive: true,
    isSelectableForMentors: true,
  },
  V01: {
    code: "V01",
    slug: "v01-fix-verification",
    title: "7-Day Fix Verification",
    mvpDisplayTitle: "7-Day Fix Verification",
    category: "Resume & Profile",
    format: "Async Video & PDF",
    durationMinutes: 15,
    listPricePaise: 14900,
    deliverable: "Per-weakness Fixed / Needs More Work checklist + comparison note (A01–A04 only).",
    shortDescription: "Verify your updated Resume, LinkedIn, or Portfolio within 7 days of an A01–A04 Async Roast & Fix.",
    isMvpActive: true,
    isSelectableForMentors: false,
  },
  A01: {
    code: "A01",
    slug: "a01-resume-roast-fix",
    title: "Async Resume Roast & Fix",
    mvpDisplayTitle: "Resume Roast & Fix",
    category: "Resume & Profile",
    format: "Async Video & PDF",
    durationMinutes: 0,
    listPricePaise: 19900,
    deliverable: "Line-by-line async teardown + optional <=5m video link + top-3 fixes.",
    shortDescription: "No scheduling needed — upload resume & receive sharp async fixes in 48h.",
    isMvpActive: true,
    isSelectableForMentors: true,
  },
  A02: {
    code: "A02",
    slug: "a02-linkedin-roast-fix",
    title: "Async LinkedIn Roast & Fix",
    mvpDisplayTitle: "LinkedIn Roast & Fix",
    category: "Resume & Profile",
    format: "Async Video & PDF",
    durationMinutes: 0,
    listPricePaise: 19900,
    deliverable: "Headline/About async teardown + recruiter searchability checklist.",
    shortDescription: "Submit LinkedIn link/PDF & get concrete async rewrites within 48h.",
    isMvpActive: true,
    isSelectableForMentors: true,
  },
  A03: {
    code: "A03",
    slug: "a03-portfolio-roast-fix",
    title: "Async Portfolio & GitHub Roast",
    mvpDisplayTitle: "Portfolio Roast & Fix",
    category: "Resume & Profile",
    format: "Async Video & PDF",
    durationMinutes: 0,
    listPricePaise: 29900,
    deliverable: "Repo/project teardown + README & architecture polish checklist.",
    shortDescription: "Sharp asynchronous audit of your repos, demos, and case studies.",
    isMvpActive: true,
    isSelectableForMentors: true,
  },
  A04: {
    code: "A04",
    slug: "a04-complete-profile-roast",
    title: "Complete Career Profile Roast & Fix",
    mvpDisplayTitle: "Full Profile Roast & Fix",
    category: "Resume & Profile",
    format: "Async Video & PDF",
    durationMinutes: 0,
    listPricePaise: 39900,
    deliverable: "Combined Resume + LinkedIn + Portfolio async teardown & action matrix.",
    shortDescription: "All-in-one asynchronous audit of your resume, LinkedIn, and GitHub.",
    isMvpActive: true,
    isSelectableForMentors: true,
  },
};

export const MVP_SERVICES_LIST: CanonicalServiceDefinition[] =
  MVP_SELECTABLE_SERVICE_CODES.map((code) => CANONICAL_SERVICES[code]);

export function isMvpSelectableService(code: string): code is ServiceCode {
  return (MVP_SELECTABLE_SERVICE_CODES as readonly string[]).includes(code);
}

export function getCanonicalServiceNetPayoutPaise(code: ServiceCode): number {
  const def = CANONICAL_SERVICES[code];
  return calculateApprovedCommercialSplit(def.listPricePaise).mentorNetPaise;
}
