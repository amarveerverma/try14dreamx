/**
 * DreamX Mentor Operating System — Comprehensive Test Suite
 * Validates:
 * 1. Canonical 80/20 commercial split & candidate discount non-dilution.
 * 2. Strict 6-service MVP scope (S01, S02, S03, S05, S06, S09) + Career Roadmap label.
 * 3. Work-email domain classification & free webmail rejection.
 * 4. Deterministic AI Qualification scoring weights (40/35/25), boundary gates,
 *    critical-gate overrides, competency floor (<2.5), and 7-day cooldown.
 * 5. Level-2 Advancement 7-criterion evaluator.
 * 6. Security hygiene assertions (no backdoor/OTP bypass strings in auth/admin routes).
 * 7. Live Supabase catalog & RLS checks.
 */

import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, "utf-8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
      const idx = trimmed.indexOf("=");
      const k = trimmed.slice(0, idx).trim();
      const v = trimmed.slice(idx + 1).trim();
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

import {
  ADVANCEMENT_REQUIREMENTS,
  CANONICAL_SERVICES,
  CUSTOM_PRICING_BOUNDS,
  MENTOR_PAYOUT_PERCENT,
  MVP_SELECTABLE_SERVICE_CODES,
  PLATFORM_ABSORBS_CANDIDATE_DISCOUNTS,
  PLATFORM_COMMISSION_PERCENT,
  calculateApprovedCommercialSplit,
  evaluateAdvancementEligibility,
  isFreeWebmailDomain,
  isKnownCorporateDomain,
  isMvpSelectableService,
} from "../src/config";
import { computeDeterministicAssessmentResult } from "../src/lib/assessment/scoring";

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string, detail = "") {
  if (condition) {
    console.log(`  [PASS] ${label}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${label}${detail ? ` — ${detail}` : ""}`);
    failed++;
  }
}

async function runTests() {
  console.log("\n======================================================");
  console.log("--- RUNNING DREAMX MENTOR OS TEST SUITE ---");
  console.log("======================================================\n");

  // 1. Commercial Rules & 80/20 Non-Dilution
  console.log("1. Commission Split & Discount Non-Dilution:");
  assert(PLATFORM_COMMISSION_PERCENT === 20, "Platform commission is exactly 20%");
  assert(MENTOR_PAYOUT_PERCENT === 80, "Mentor net share is exactly 80%");
  assert(
    PLATFORM_ABSORBS_CANDIDATE_DISCOUNTS === true,
    "Platform absorbs all candidate discounts"
  );
  const splitS06 = calculateApprovedCommercialSplit(149900);
  assert(
    splitS06.listPricePaise === 149900 &&
      splitS06.platformFeePaise === 29980 &&
      splitS06.mentorNetPaise === 119920,
    "S06 (₹1,499) splits cleanly into ₹299.80 fee and ₹1,199.20 mentor net"
  );

  // 2. Canonical 6 MVP Services
  console.log("\n2. Canonical 6 MVP Services Catalog:");
  assert(
    MVP_SELECTABLE_SERVICE_CODES.length === 6 &&
      ["S01", "S02", "S03", "S05", "S06", "S09"].every((c) =>
        isMvpSelectableService(c)
      ),
    "Exactly S01, S02, S03, S05, S06, S09 are mentor-selectable MVP services"
  );
  assert(
    !isMvpSelectableService("S04") &&
      !isMvpSelectableService("S07") &&
      !isMvpSelectableService("S08") &&
      !isMvpSelectableService("S10"),
    "Phase-2 services (S04, S07, S08, S10) are excluded from MVP onboarding"
  );
  assert(
    CANONICAL_SERVICES.S09.mvpDisplayTitle === "Career Roadmap Session" &&
      CANONICAL_SERVICES.S09.listPricePaise === 89900 &&
      CANONICAL_SERVICES.S06.listPricePaise === 149900,
    "S09 Career Roadmap Session (₹899) & S06 (₹1,499) match live catalog"
  );

  // 3. Domain Classification & Work Email Guard
  console.log("\n3. Work Email Domain Rules:");
  assert(
    isFreeWebmailDomain("candidate@gmail.com") === true &&
      isFreeWebmailDomain("mentor@yahoo.co.in") === true &&
      isFreeWebmailDomain("dev@proton.me") === true,
    "Free webmail providers are blocked from corporate OTP track"
  );
  assert(
    isFreeWebmailDomain("staff@google.com") === false &&
      isKnownCorporateDomain("staff@google.com") === true,
    "Verified employer domain recognized properly"
  );

  // 4. Deterministic AI Qualification Scoring Engine
  console.log("\n4. AI Qualification Scoring & Gates:");
  const passOutcome = computeDeterministicAssessmentResult("S06", "Technical Mock", [
    {
      questionId: "q1",
      questionOrder: 1,
      challengerScore: 4.5,
      coachingScore: 4.5,
      alignmentScore: 4.0,
      criticalGatePassed: true,
    },
  ]);
  // (4.5/5)*40 + (4.5/5)*35 + (4.0/5)*25 = 36 + 31.5 + 20 = 87.5
  assert(
    passOutcome.totalScore === 87.5 && passOutcome.status === "passed",
    `High balanced score (87.5) auto-approves [got ${passOutcome.totalScore} / ${passOutcome.status}]`
  );

  const exact85 = computeDeterministicAssessmentResult("S01", "Resume Review", [
    {
      questionId: "q1",
      questionOrder: 1,
      challengerScore: 4.0,
      coachingScore: 4.5,
      alignmentScore: 4.3,
      criticalGatePassed: true,
    },
  ]);
  assert(
    exact85.totalScore === 85 && exact85.status === "passed",
    `Exact boundary score 85.0 passes [got ${exact85.totalScore} / ${exact85.status}]`
  );

  const review70 = computeDeterministicAssessmentResult("S02", "ATS Optimization", [
    {
      questionId: "q1",
      questionOrder: 1,
      challengerScore: 3.5,
      coachingScore: 3.5,
      alignmentScore: 3.5,
      criticalGatePassed: true,
    },
  ]);
  assert(
    review70.totalScore === 70 && review70.status === "review_required",
    `Score 70.0 routes to human review [got ${review70.totalScore} / ${review70.status}]`
  );

  const fail69 = computeDeterministicAssessmentResult("S03", "LinkedIn Review", [
    {
      questionId: "q1",
      questionOrder: 1,
      challengerScore: 3.4,
      coachingScore: 3.5,
      alignmentScore: 3.5,
      criticalGatePassed: true,
    },
  ]);
  assert(
    fail69.totalScore < 70 &&
      fail69.status === "failed" &&
      fail69.retakeCooldownDays === 7,
    `Score < 70 triggers 7-day cooldown failure [got ${fail69.totalScore} / ${fail69.status}]`
  );

  const gateOverride = computeDeterministicAssessmentResult("S05", "Behavioral Mock", [
    {
      questionId: "q1",
      questionOrder: 1,
      challengerScore: 5.0,
      coachingScore: 5.0,
      alignmentScore: 5.0,
      criticalGatePassed: false,
      criticalFailureReason: "Violated structured feedback ethics boundary.",
    },
  ]);
  assert(
    gateOverride.totalScore === 100 &&
      gateOverride.criticalGatesPassed === false &&
      gateOverride.status === "review_required",
    "Critical gate failure prevents auto-pass even at 100/100"
  );

  const floorBreach = computeDeterministicAssessmentResult("S09", "Career Roadmap Session", [
    {
      questionId: "q1",
      questionOrder: 1,
      challengerScore: 5.0,
      coachingScore: 5.0,
      alignmentScore: 2.0,
      criticalGatePassed: true,
    },
  ]);
  assert(
    floorBreach.totalScore === 85 &&
      floorBreach.criticalGatesPassed === false &&
      floorBreach.status === "review_required",
    "Sub-score < 2.5 breaches minimum competency floor and blocks auto-pass"
  );

  // 5. Level-2 Advancement 7-Criterion Evaluator
  console.log("\n5. Advancement Eligibility Rules:");
  assert(
    ADVANCEMENT_REQUIREMENTS.requiredCompletedSessions === 25 &&
      CUSTOM_PRICING_BOUNDS.minPricePaise === 29900 &&
      CUSTOM_PRICING_BOUNDS.maxPricePaise === 999900,
    "Advancement 25-session bar and custom price bounds (₹299–₹9,999) verified"
  );

  const baseEligible = {
    completedSessionsCount: 25,
    averageRating: 4.5,
    reviewCount: 10,
    onTimeSlaRate: 95,
    noShowRate: 5,
    accountStatus: "active" as const,
    unresolvedSeriousComplaints: 0,
  };
  assert(
    evaluateAdvancementEligibility(baseEligible).eligible === true,
    "Mentor meeting all 7 exact boundaries is eligible"
  );
  assert(
    evaluateAdvancementEligibility({ ...baseEligible, completedSessionsCount: 24 })
      .eligible === false,
    "24 completed sessions -> ineligible"
  );
  assert(
    evaluateAdvancementEligibility({ ...baseEligible, reviewCount: 9 })
      .eligible === false,
    "9 reviews -> ineligible even with 4.5 rating"
  );
  assert(
    evaluateAdvancementEligibility({ ...baseEligible, averageRating: 4.49 })
      .eligible === false,
    "4.49 avg rating -> ineligible"
  );
  assert(
    evaluateAdvancementEligibility({ ...baseEligible, onTimeSlaRate: 94.9 })
      .eligible === false,
    "SLA < 95% -> ineligible"
  );
  assert(
    evaluateAdvancementEligibility({ ...baseEligible, noShowRate: 5.1 })
      .eligible === false,
    "No-show > 5% -> ineligible"
  );
  assert(
    evaluateAdvancementEligibility({
      ...baseEligible,
      accountStatus: "restricted",
    }).eligible === false,
    "Restricted standing -> ineligible"
  );
  assert(
    evaluateAdvancementEligibility({
      ...baseEligible,
      unresolvedSeriousComplaints: 1,
    }).eligible === false,
    "Open serious complaint -> ineligible"
  );

  // 6. Security Hygiene Checks
  console.log("\n6. Security Backdoor Removal Assertions:");
  const filesToInspect = [
    "src/app/api/admin/promote/route.ts",
    "src/app/api/admin/overview/route.ts",
    "src/app/admin/layout.tsx",
    "src/app/api/mentor/verify-work-email/route.ts",
  ];
  for (const rel of filesToInspect) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf-8");
    const lower = content.toLowerCase();
    assert(
      !lower.includes("amarveer") && !lower.includes("isplatformowner"),
      `${rel} contains zero hardcoded owner backdoors`
    );
  }
  const otpRoute = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/mentor/verify-work-email/route.ts"),
    "utf-8"
  );
  assert(!otpRoute.includes("123456"), "OTP route has zero hardcoded bypass codes");

  // 7. Live Supabase Catalog & RLS Sanity Check
  console.log("\n7. Live Supabase Catalog & RLS Verification:");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anonKey) {
    const sb = createClient(url, anonKey);
    const { data: svcRows, error: svcErr } = await sb
      .from("services")
      .select("code, is_mvp_active, is_selectable_for_mentors, mvp_display_title")
      .eq("is_selectable_for_mentors", true);

    assert(
      !svcErr && Array.isArray(svcRows) && svcRows.length === 6,
      `Live DB exposes strictly 6 mentor-selectable MVP services [got ${svcRows?.length ?? 0}]`
    );

    const { data: otpLeak } = await sb
      .from("work_email_otp_challenges")
      .select("id")
      .limit(1);
    assert(
      !otpLeak || otpLeak.length === 0,
      "Anonymous client cannot read work_email_otp_challenges"
    );

    const { data: docLeak } = await sb
      .from("mentor_verification_documents")
      .select("id")
      .limit(1);
    assert(
      !docLeak || docLeak.length === 0,
      "Anonymous client cannot read private mentor_verification_documents"
    );
  } else {
    assert(
      false,
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY in environment"
    );
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
