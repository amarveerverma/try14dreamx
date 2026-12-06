/**
 * DreamX Shared Student + Mentor Integration Verification Suite (Flows D & E)
 *
 * Verifies against live Supabase (without service-role bypass):
 * 1. Pure IST slot helper exclusion guarantees (blocked dates, busy windows, past slots).
 * 2. Flow D: Anon PII blocking, RLS table isolation, unpublished 403 vs missing 404,
 *    non-admin privilege rejection, and mentor sensitive-column trigger guard.
 * 3. Flow E: Concurrent atomic slot hold (single winner), duplicate confirm idempotency,
 *    and 80/20 mentor settlement non-dilution under candidate discounts.
 */

import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/types";
import {
  computeIstUpcomingSlots,
  computePublicSlotDays,
} from "../src/lib/mentors/directory-client";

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

function makeClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  return createClient<Database>(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function runTests() {
  console.log("\n=============================================================");
  console.log("--- RUNNING SHARED STUDENT-MENTOR INTEGRATION TESTS (D & E) ---");
  console.log("=============================================================\n");

  // -----------------------------------------------------------------
  // 1. Unit checks for pure IST slot computation
  // -----------------------------------------------------------------
  console.log("1. Pure IST Slot Calculation & Busy/Blocked Filtering:");
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const tomorrowIst = new Date(istNow.getTime() + 86400 * 1000);
  const tomorrowIso = tomorrowIst.toISOString().slice(0, 10);
  const tomorrowDow = tomorrowIst.getUTCDay();

  const busyStartIso = new Date(`${tomorrowIso}T19:00:00+05:30`).toISOString();
  const busyEndIso = new Date(`${tomorrowIso}T19:45:00+05:30`).toISOString();

  const slotDays = computePublicSlotDays({
    slots: [
      { id: "slot-busy", dayOfWeek: tomorrowDow, startTime: "19:00", endTime: "19:45" },
      { id: "slot-free", dayOfWeek: tomorrowDow, startTime: "21:00", endTime: "21:45" },
    ],
    exceptions: [],
    busyWindows: [{ sessionStart: busyStartIso, sessionEnd: busyEndIso }],
    daysAhead: 3,
  });

  const tomorrowDayObj = slotDays.find((d) => d.dateIso === tomorrowIso);
  assert(
    Boolean(tomorrowDayObj) &&
      tomorrowDayObj?.slots.length === 1 &&
      tomorrowDayObj.slots[0].id === "slot-free",
    "computePublicSlotDays excludes active busy windows cleanly"
  );

  const blockedDays = computePublicSlotDays({
    slots: [{ id: "slot-free", dayOfWeek: tomorrowDow, startTime: "21:00", endTime: "21:45" }],
    exceptions: [{ exceptionDate: tomorrowIso, exceptionType: "blocked", startTime: null, endTime: null }],
    busyWindows: [],
    daysAhead: 3,
  });
  assert(
    !blockedDays.some((d) => d.dateIso === tomorrowIso),
    "computePublicSlotDays removes blocked exception dates completely"
  );

  const flatSlots = computeIstUpcomingSlots({
    availabilitySlots: [
      { id: "slot-busy", dayOfWeek: tomorrowDow, startTime: "19:00", endTime: "19:45" },
      { id: "slot-free", dayOfWeek: tomorrowDow, startTime: "21:00", endTime: "21:45" },
    ],
    exceptions: [],
    busyWindows: [{ sessionStart: busyStartIso, sessionEnd: busyEndIso }],
    durationMinutes: 45,
    daysAhead: 3,
  });
  const markedBusy = flatSlots.find((s) => s.availabilitySlotId === "slot-busy");
  const markedFree = flatSlots.find((s) => s.availabilitySlotId === "slot-free");
  assert(
    markedBusy?.status === "Unavailable" && markedFree?.status === "Available",
    "computeIstUpcomingSlots separates busy vs available slots"
  );

  // -----------------------------------------------------------------
  // 2. Flow D — Anon RLS PII Isolation & RPC Error Semantics
  // -----------------------------------------------------------------
  console.log("\n2. Flow D — Anon Privacy, RLS & Error Semantics:");
  const anon = makeClient();

  const [
    anonProfiles,
    anonMentors,
    anonStudents,
    anonJourney,
    anonSupport,
    notFoundUuid,
    notFoundSlug,
    dirRes,
  ] = await Promise.all([
    anon.from("profiles").select("id, email, phone").limit(5),
    anon.from("mentor_profiles").select("id, upi_id, bank_account_number").limit(5),
    anon.from("student_profiles").select("id, resume_url").limit(5),
    anon.from("career_journey_tasks").select("id, title").limit(5),
    anon.from("support_messages").select("id, email, message").limit(5),
    anon.rpc("get_public_mentor_profile", { p_identifier: "00000000-0000-0000-0000-000000000000" }),
    anon.rpc("get_public_mentor_profile", { p_identifier: "non-existent-mentor-slug-qa" }),
    anon.rpc("get_public_mentor_directory"),
  ]);

  assert(
    !anonProfiles.data || anonProfiles.data.length === 0,
    "Anon cannot read profiles PII rows"
  );
  assert(
    !anonMentors.data || anonMentors.data.length === 0,
    "Anon cannot read mentor_profiles payout/bank/gov-ID rows"
  );
  assert(
    !anonStudents.data || anonStudents.data.length === 0,
    "Anon cannot read student_profiles private records"
  );
  assert(
    !anonJourney.data || anonJourney.data.length === 0,
    "Anon cannot read career_journey_tasks"
  );
  assert(
    !anonSupport.data || anonSupport.data.length === 0,
    "Anon cannot read support_messages (PII tightened)"
  );

  const nfUuidObj = (notFoundUuid.data || {}) as Record<string, unknown>;
  const nfSlugObj = (notFoundSlug.data || {}) as Record<string, unknown>;
  assert(
    nfUuidObj.access_status === "not_found" && nfSlugObj.access_status === "not_found",
    "get_public_mentor_profile returns access_status=not_found for missing UUID and slug"
  );

  const dirList = Array.isArray(dirRes.data)
    ? (dirRes.data as Array<Record<string, unknown>>)
    : [];
  const dirHasPiiLeak = dirList.some(
    (m) =>
      "email" in m ||
      "phone" in m ||
      "upi_id" in m ||
      "bank_account_number" in m ||
      "bank_ifsc" in m
  );
  assert(!dirHasPiiLeak, "get_public_mentor_directory exposes zero raw PII keys");

  // -----------------------------------------------------------------
  // 3. Flow D/E — Multi-Actor Security, Concurrency & Settlement Math
  // -----------------------------------------------------------------
  console.log("\n3. Flow D & E — Auth Isolation, Concurrency & 80/20 Settlement:");
  const adminEmail = process.env.QA_ADMIN_EMAIL || "allthingsknowledgeyt@gmail.com";
  const adminPassword = process.env.QA_ADMIN_PASSWORD || "amar@10032005";

  const adminClient = makeClient();
  const { data: adminSign, error: adminErr } = await adminClient.auth.signInWithPassword({
    email: adminEmail,
    password: adminPassword,
  });

  if (adminErr || !adminSign.user) {
    assert(false, "Admin sign-in available for live multi-actor concurrency test", adminErr?.message);
    console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
    if (failed > 0) process.exit(1);
    return;
  }

  const ts = Date.now();
  const stu1Client = makeClient();
  const stu2Client = makeClient();
  const mentorClient = makeClient();

  const [s1Res, s2Res, mRes] = await Promise.all([
    stu1Client.auth.signUp({
      email: `qa.stu1.${ts}@gmail.com`,
      password: `DreamxTest#${ts}A`,
      options: { data: { full_name: "QA Student One", role: "student" } },
    }),
    stu2Client.auth.signUp({
      email: `qa.stu2.${ts}@gmail.com`,
      password: `DreamxTest#${ts}B`,
      options: { data: { full_name: "QA Student Two", role: "student" } },
    }),
    mentorClient.auth.signUp({
      email: `qa.men.${ts}@gmail.com`,
      password: `DreamxTest#${ts}M`,
      options: { data: { full_name: "QA Integration Mentor", role: "mentor" } },
    }),
  ]);

  const stu1 = s1Res.data.user;
  const stu2 = s2Res.data.user;
  const mentorUser = mRes.data.user;

  assert(
    Boolean(stu1 && stu2 && mentorUser && s1Res.data.session && mRes.data.session),
    "Fresh QA student & mentor accounts auto-confirmed with sessions (OTP-free signup)"
  );

  if (!stu1 || !stu2 || !mentorUser) {
    console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
    process.exit(1);
  }

  // Student 1 submits 10-step onboarding (verified RPC sync)
  const { error: onbErr } = await stu1Client.rpc("submit_student_profile_onboarding", {
    p_user_id: stu1.id,
    p_segment: "early_career",
    p_full_name: "QA Student One",
    p_location: "Bengaluru",
    p_college_or_company: "Acme Corp",
    p_education: { degree: "B.Tech", institution: "NIT", graduationYear: "2023" },
    p_career_goals: ["SDE-2 Interview Prep"],
    p_primary_challenge: "System Design depth",
    p_target_role: "Backend SDE-2",
    p_target_domain: "Backend & Cloud",
    p_target_company_tier: "Product MNCs",
    p_target_ctc: 32,
    p_skills: ["TypeScript", "Postgres"],
    p_interests: ["Distributed Systems"],
    p_linkedin_url: "https://linkedin.com/in/qastudent1",
    p_github_url: "https://github.com/qastudent1",
    p_portfolio_url: "https://github.com/qastudent1",
  });
  assert(!onbErr, "submit_student_profile_onboarding RPC succeeds without forced 8-D readiness", onbErr?.message);

  const { data: syncedSp } = await stu1Client
    .from("student_profiles")
    .select("location, career_stage, target_role, target_domain, skills, career_goals")
    .eq("id", stu1.id)
    .single();
  assert(
    syncedSp?.location === "Bengaluru" &&
      syncedSp?.target_domain === "Backend & Cloud" &&
      Array.isArray(syncedSp?.skills) &&
      syncedSp.skills.includes("TypeScript"),
    "Student onboarding fields synchronize directly into student_profiles"
  );

  // Verify Student 1 cannot read Student 2's student_profiles
  const { data: crossStu } = await stu1Client
    .from("student_profiles")
    .select("id")
    .eq("id", stu2.id);
  assert(
    !crossStu || crossStu.length === 0,
    "Cross-student access to student_profiles is blocked by RLS"
  );

  // Verify Student 1 cannot invoke admin RPCs
  const { error: nonAdminRpcErr } = await stu1Client.rpc("admin_review_mentor_verification", {
    p_mentor_id: mentorUser.id,
    p_action: "approve",
    p_reviewer_notes: "Unauthorized probe",
  });
  assert(
    Boolean(nonAdminRpcErr),
    "Non-admin student is rejected from admin_review_mentor_verification RPC"
  );

  // Verify Mentor cannot directly tamper verification_status via table update
  await mentorClient.from("mentor_profiles").insert({
    id: mentorUser.id,
    current_employer: "DreamX QA Labs",
    job_title: "Staff Software Engineer",
    years_of_experience: 7,
    domains: ["Backend & Distributed Systems"],
  });

  const { error: tamperErr } = await mentorClient
    .from("mentor_profiles")
    .update({ verification_status: "approved", advancement_status: "approved" })
    .eq("id", mentorUser.id);
  assert(
    Boolean(tamperErr),
    "Direct client UPDATE to verification_status/advancement_status blocked by trigger"
  );

  // Verify unpublished mentor profile returns forbidden to Student 1, owner_preview to Mentor
  const [stuViewUnpub, menViewUnpub] = await Promise.all([
    stu1Client.rpc("get_public_mentor_profile", { p_identifier: mentorUser.id }),
    mentorClient.rpc("get_public_mentor_profile", { p_identifier: mentorUser.id }),
  ]);
  assert(
    (stuViewUnpub.data as Record<string, unknown>)?.access_status === "forbidden",
    "Unpublished mentor profile returns access_status=forbidden to non-owner student"
  );
  assert(
    (menViewUnpub.data as Record<string, unknown>)?.access_status === "owner_preview",
    "Unpublished mentor profile returns access_status=owner_preview to owner mentor"
  );

  // Admin approves mentor + service S01; Mentor adds slot & publishes via update_mentor_profile_dossier
  const [appAdm, svcAdm] = await Promise.all([
    adminClient.rpc("admin_review_mentor_verification", {
      p_mentor_id: mentorUser.id,
      p_action: "approve",
      p_reviewer_notes: "QA integration verification",
    }),
    adminClient.rpc("admin_review_service_qualification", {
      p_mentor_id: mentorUser.id,
      p_service_code: "S01",
      p_decision: "approve",
      p_reviewer_notes: "QA service qualification",
    }),
  ]);
  assert(
    !appAdm.error && !svcAdm.error,
    "Admin approves QA mentor verification & service S01 qualification",
    appAdm.error?.message || svcAdm.error?.message
  );

  // Insert availability slot for tomorrow IST day-of-week & enable active bookings + publish
  const { data: slotRow, error: slotInsErr } = await mentorClient
    .from("mentor_availability_slots")
    .insert({
      mentor_id: mentorUser.id,
      day_of_week: tomorrowDow,
      start_time: "21:00:00",
      end_time: "21:45:00",
      timezone: "Asia/Kolkata",
      is_active: true,
    })
    .select("id")
    .single();

  const { error: tamperSvcErr } = await mentorClient
    .from("mentor_service_approvals")
    .update({ status: "rejected" })
    .eq("mentor_id", mentorUser.id)
    .eq("service_code", "S01");
  assert(
    Boolean(tamperSvcErr),
    "Mentor cannot directly mutate mentor_service_approvals.status via client update"
  );

  const { error: toggleSvcErr } = await mentorClient
    .from("mentor_service_approvals")
    .update({ active_for_bookings: true, direct_booking_enabled: true })
    .eq("mentor_id", mentorUser.id)
    .eq("service_code", "S01");
  assert(
    !toggleSvcErr,
    "Mentor can cleanly toggle active_for_bookings on approved service via RLS + column trigger",
    toggleSvcErr?.message
  );

  const callMentorDossier = async (params: Record<string, unknown>) =>
    (
      mentorClient as unknown as {
        rpc: (
          fn: string,
          args: Record<string, unknown>
        ) => Promise<{ data: unknown; error: { message?: string } | null }>;
      }
    ).rpc("update_mentor_profile_dossier", params);

  const { data: dossierRes, error: dossierErr } = await callMentorDossier({
    p_user_id: mentorUser.id,
    p_headline: "Staff SWE — QA Integration Mentor",
    p_bio: "Mentoring backend engineers on distributed architecture and interviews.",
    p_location: "Bengaluru",
    p_languages: ["English", "Hindi"],
    p_skills: ["Distributed Systems", "Go", "Postgres"],
    p_is_published: true,
    p_is_accepting_direct_bookings: true,
  });
  assert(
    !slotInsErr && Boolean(slotRow?.id) && !dossierErr && Boolean((dossierRes as Record<string, unknown>)?.slug),
    "Published mentor dossier & availability slot configured cleanly",
    slotInsErr?.message || dossierErr?.message
  );

  // Upload private resume for Student 1 and verify cross-user Storage isolation before booking
  const resumeObjectPath = `${stu1.id}/resume-${ts}.pdf`;
  const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj <<>> endobj\ntrailer <<>>\n%%EOF\n", "utf-8");
  const { error: resUploadErr } = await stu1Client.storage
    .from("resumes")
    .upload(resumeObjectPath, pdfBytes, { contentType: "application/pdf", upsert: true });
  const [stu2SignAttempt, unbookedMentorSignAttempt] = await Promise.all([
    stu2Client.storage.from("resumes").createSignedUrl(resumeObjectPath, 60),
    mentorClient.storage.from("resumes").createSignedUrl(resumeObjectPath, 60),
  ]);
  assert(
    !resUploadErr &&
      !stu2SignAttempt.data?.signedUrl &&
      !unbookedMentorSignAttempt.data?.signedUrl,
    "Private resume upload succeeds and denies unbooked mentor / other students cleanly",
    resUploadErr?.message
  );

  const storedResumeRef = `storage://resumes/${resumeObjectPath}`;

  // Now Student 1 & Student 2 concurrently attempt claim_booking_slot for identical window
  const claimStartIso = new Date(`${tomorrowIso}T21:00:00+05:30`).toISOString();
  const claimEndIso = new Date(`${tomorrowIso}T21:45:00+05:30`).toISOString();

  const [c1, c2] = await Promise.all([
    stu1Client.rpc("claim_booking_slot", {
      p_student_id: stu1.id,
      p_mentor_id: mentorUser.id,
      p_service_code: "S01",
      p_slot_id: slotRow!.id,
      p_session_start: claimStartIso,
      p_session_end: claimEndIso,
      p_amount_paise: 59900,
      p_resume_url: storedResumeRef,
    }),
    stu2Client.rpc("claim_booking_slot", {
      p_student_id: stu2.id,
      p_mentor_id: mentorUser.id,
      p_service_code: "S01",
      p_slot_id: slotRow!.id,
      p_session_start: claimStartIso,
      p_session_end: claimEndIso,
      p_amount_paise: 59900,
    }),
  ]);

  const winners = [c1, c2].filter((r) => !r.error && r.data);
  const losers = [c1, c2].filter((r) => r.error);
  assert(
    winners.length === 1 &&
      losers.length === 1 &&
      (losers[0].error?.message || "").includes("SLOT_ALREADY_HELD_OR_BOOKED"),
    "Concurrent claim_booking_slot yields strictly 1 winner and rejects overlap with SLOT_ALREADY_HELD_OR_BOOKED",
    `winners=${winners.length}, losers=${losers.length}, err=${losers.map((l) => l.error?.message).join(" | ")}`
  );

  if (winners.length === 1) {
    const winningBooking = winners[0].data as Record<string, unknown>;
    const winningBookingId = String(winningBooking.booking_id);
    const winnerClient = winners[0] === c1 ? stu1Client : stu2Client;

    const conf1 = await winnerClient.rpc("confirm_booking_payment", {
      p_booking_id: winningBookingId,
      p_payment_reference: `qa_pay_${ts}`,
    });
    const conf2 = await winnerClient.rpc("confirm_booking_payment", {
      p_booking_id: winningBookingId,
      p_payment_reference: `qa_pay_${ts}`,
    });

    assert(
      !conf1.error &&
        !conf2.error &&
        (conf2.data as Record<string, unknown>)?.idempotent === true,
      "confirm_booking_payment is strictly idempotent on repeated call",
      conf1.error?.message || conf2.error?.message
    );
  }

  // Deterministic booked-mentor resume access + structured report -> Career Journey proposed task -> Feedback
  const stu1StartIso = new Date(`${tomorrowIso}T22:00:00+05:30`).toISOString();
  const stu1EndIso = new Date(`${tomorrowIso}T22:45:00+05:30`).toISOString();
  const stu1Claim = await stu1Client.rpc("claim_booking_slot", {
    p_student_id: stu1.id,
    p_mentor_id: mentorUser.id,
    p_service_code: "S01",
    p_slot_id: slotRow!.id,
    p_session_start: stu1StartIso,
    p_session_end: stu1EndIso,
    p_amount_paise: 59900,
    p_resume_url: storedResumeRef,
  });
  const stu1BookingId = String((stu1Claim.data as Record<string, unknown> | null)?.booking_id || "");
  const stu1Conf = stu1BookingId
    ? await stu1Client.rpc("confirm_booking_payment", {
        p_booking_id: stu1BookingId,
        p_payment_reference: `qa_pay_det_${ts}`,
      })
    : null;
  assert(
    !stu1Claim.error && Boolean(stu1BookingId) && Boolean(stu1Conf && !stu1Conf.error),
    "Deterministic student booking with attached resume confirms cleanly",
    stu1Claim.error?.message || stu1Conf?.error?.message
  );

  const { data: bookedSign } = await mentorClient.storage
    .from("resumes")
    .createSignedUrl(resumeObjectPath, 60);
  assert(
    Boolean(bookedSign?.signedUrl),
    "Booked mentor receives signed URL access to confirmed student resume"
  );

  // Verify both Student and Mentor can record session attendance via RLS policy
  const [stuAtt, menAtt] = await Promise.all([
    stu1Client
      .from("session_attendance")
      .insert({ booking_id: stu1BookingId, user_id: stu1.id, role: "student", status: "joined" })
      .select("id")
      .single(),
    mentorClient
      .from("session_attendance")
      .insert({ booking_id: stu1BookingId, user_id: mentorUser.id, role: "mentor", status: "joined" })
      .select("id")
      .single(),
  ]);
  assert(
    !stuAtt.error && Boolean(stuAtt.data?.id) && !menAtt.error && Boolean(menAtt.data?.id),
    "Both booking participants can record session_attendance via RLS",
    stuAtt.error?.message || menAtt.error?.message
  );

  const { data: repRes, error: repErr } = await mentorClient.rpc(
    "submit_structured_session_report",
    {
      p_booking_id: stu1BookingId,
      p_mentor_id: mentorUser.id,
      p_summary_notes: "Strong API fundamentals; focus next on partition keys and SLO budgets.",
      p_strengths: ["Clean REST decomposition", "Clear communication"],
      p_growth_areas: ["Consistent hashing trade-offs"],
      p_action_items: [
        { action: "Read DDIA Ch. 6 & benchmark partition skew", priority: "High", timeframe: "Within 7 days" },
      ],
      p_rubric_scores: { Technical_Depth: 4, Communication: 4.5 },
    }
  );
  const { data: tasksAfterReport } = await stu1Client
    .from("career_journey_tasks")
    .select("id, status, title")
    .eq("user_id", stu1.id);
  const reportTask = (tasksAfterReport || []).find((t) => t.title.includes("DDIA"));
  assert(
    !repErr && Boolean(repRes) && reportTask?.status === "proposed",
    "Mentor structured report creates 'proposed' action item task in student career_journey_tasks",
    repErr?.message
  );

  const { error: accTaskErr } = reportTask
    ? await stu1Client
        .from("career_journey_tasks")
        .update({ status: "accepted" })
        .eq("id", reportTask.id)
    : { error: { message: "Missing proposed task" } };
  const { data: revRes, error: revErr } = await stu1Client.rpc("submit_session_feedback", {
    p_booking_id: stu1BookingId,
    p_student_id: stu1.id,
    p_rating: 5,
    p_feedback_text: "Practical feedback and clear next steps.",
  });
  assert(
    !accTaskErr && !revErr && Boolean(revRes),
    "Student accepts proposed journey task and submits verified session rating/review",
    accTaskErr?.message || revErr?.message
  );

  // Verify 80/20 non-dilution settlement math (S01 list price = 59900 paise -> mentor gets 80% = 47920 regardless of candidate discount)
  const { data: settleData, error: settleErr } = await mentorClient.rpc(
    "compute_authoritative_mentor_settlement",
    {
      p_mentor_id: mentorUser.id,
      p_service_code: "S01",
      p_paid_paise: 50915, // e.g., 15% candidate discount
    }
  );
  const settleObj = (settleData || {}) as Record<string, number>;
  assert(
    !settleErr &&
      Number(settleObj.gross_paise) === 59900 &&
      Number(settleObj.mentor_net_paise) === 47920,
    `80% mentor net payout (47920 paise) is never diluted by candidate discount [got ${settleObj.mentor_net_paise}]`
  );

  // Verify post-approval credential edit triggers re-verification & hides public profile cleanly
  const { data: reVerifyRes, error: reVerifyErr } = await callMentorDossier({
    p_user_id: mentorUser.id,
    p_current_employer: "DreamX Edited Employer Corp",
  });
  const rvObj = (reVerifyRes || {}) as Record<string, unknown>;
  const { data: afterEditView } = await stu1Client.rpc("get_public_mentor_profile", {
    p_identifier: mentorUser.id,
  });
  assert(
    !reVerifyErr &&
      rvObj.verification_reset_triggered === true &&
      rvObj.is_published === false &&
      (afterEditView as Record<string, unknown>)?.access_status === "forbidden",
    "Credential edit after approval resets verification to in_review and hides public profile (403)"
  );

  // Cleanup: unpublish QA test mentor so live directory stays clean of synthetic QA rows
  await callMentorDossier({
    p_user_id: mentorUser.id,
    p_is_published: false,
    p_is_accepting_direct_bookings: false,
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Shared integration test runner crashed:", err);
  process.exit(1);
});
