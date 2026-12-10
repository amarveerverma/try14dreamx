import "server-only";

import { createAdminClient } from "@/lib/supabase/service-role";
import { runPrivacySafetyScan } from "@/lib/ai/career-engine-ai";

export function makeCandidateAlias(seedId?: string | null): string {
  const clean = String(seedId || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 4)
    .toUpperCase();
  const rand = Math.floor(100 + Math.random() * 900);
  return `Candidate #${clean || rand}`;
}

export async function createOrResolveRedactedResumePath(params: {
  studentId: string;
  rawText?: string | null;
}): Promise<string | null> {
  const admin = createAdminClient();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET_RESUMES || "resumes";

  const { data: existingRedacted } = await admin
    .from("student_documents" as never)
    .select("storage_path")
    .eq("student_id", params.studentId)
    .eq("doc_type", "redacted_resume")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const existingPath = (existingRedacted as { storage_path?: string } | null)?.storage_path;
  if (existingPath && !params.rawText?.trim()) {
    return existingPath;
  }

  const [{ data: sp }, { data: profile }] = await Promise.all([
    admin
      .from("student_profiles")
      .select("target_role, target_domain, skills, career_goals, primary_challenge, college_or_company")
      .eq("id", params.studentId)
      .maybeSingle(),
    admin
      .from("profiles")
      .select("full_name, segment")
      .eq("id", params.studentId)
      .maybeSingle(),
  ]);

  const rawTextSource =
    params.rawText?.trim() ||
    [
      "ANONYMOUS CANDIDATE BRIEF (PII REDACTED)",
      `Segment: ${profile?.segment || "Tech Candidate"}`,
      `Target Role: ${sp?.target_role || "Not specified"}`,
      `Target Domain: ${sp?.target_domain || "Not specified"}`,
      `Skills: ${Array.isArray(sp?.skills) ? sp.skills.join(", ") : ""}`,
      `Career Goals: ${Array.isArray(sp?.career_goals) ? sp.career_goals.join(" | ") : ""}`,
      `Primary Challenge: ${sp?.primary_challenge || "Not specified"}`,
    ].join("\n");

  const scan = await runPrivacySafetyScan(rawTextSource);
  const redactedBody =
    profile?.full_name && profile.full_name.trim().length > 2
      ? scan.redactedText.replaceAll(profile.full_name.trim(), "[REDACTED_NAME]")
      : scan.redactedText;

  const storagePath = `redacted/${params.studentId}/anon_${Date.now()}.txt`;
  const { error: upErr } = await admin.storage
    .from(bucket)
    .upload(storagePath, Buffer.from(redactedBody, "utf-8"), {
      contentType: "text/plain; charset=utf-8",
      upsert: true,
    });

  if (upErr) {
    return existingPath || null;
  }

  const fullStorageUri = `storage://${bucket}/${storagePath}`;
  await admin.from("student_documents" as never).insert({
    student_id: params.studentId,
    doc_type: "redacted_resume",
    title: "Anonymous Mode Redacted Profile Brief",
    storage_path: fullStorageUri,
    retention_expires_at: new Date(Date.now() + 180 * 86400 * 1000).toISOString(),
  } as never);

  return fullStorageUri;
}

export async function attachBookingAnonymity(params: {
  bookingId: string;
  studentId: string;
  isAnonymousMode: boolean;
  sharedDocumentIds?: string[];
  redactedResumeText?: string | null;
}) {
  const admin = createAdminClient();
  const sharedIds = Array.isArray(params.sharedDocumentIds)
    ? params.sharedDocumentIds.filter(Boolean)
    : [];

  let candidateAlias: string | null = null;
  let redactedResumePath: string | null = null;

  if (params.isAnonymousMode) {
    candidateAlias = makeCandidateAlias(params.bookingId);
    redactedResumePath = await createOrResolveRedactedResumePath({
      studentId: params.studentId,
      rawText: params.redactedResumeText,
    });
  }

  await admin
    .from("bookings")
    .update({
      is_anonymous_mode: params.isAnonymousMode,
      candidate_alias: candidateAlias,
      shared_document_ids: sharedIds,
      redacted_resume_path: redactedResumePath,
    } as never)
    .eq("id", params.bookingId);

  return { candidateAlias, redactedResumePath };
}

export async function attachSmartMatchAnonymity(params: {
  requestId: string;
  studentId: string;
  isAnonymousMode: boolean;
  sharedDocumentIds?: string[];
  redactedResumeText?: string | null;
}) {
  const admin = createAdminClient();
  const sharedIds = Array.isArray(params.sharedDocumentIds)
    ? params.sharedDocumentIds.filter(Boolean)
    : [];

  let candidateAlias: string | null = null;
  let redactedResumePath: string | null = null;

  if (params.isAnonymousMode) {
    candidateAlias = makeCandidateAlias(params.requestId);
    redactedResumePath = await createOrResolveRedactedResumePath({
      studentId: params.studentId,
      rawText: params.redactedResumeText,
    });
  }

  await admin
    .from("smart_match_requests" as never)
    .update({
      is_anonymous_mode: params.isAnonymousMode,
      candidate_alias: candidateAlias,
      shared_document_ids: sharedIds,
      redacted_resume_path: redactedResumePath,
    } as never)
    .eq("id", params.requestId);
}

export async function copyAnonymousFlagsFromSmartMatchToBooking(
  requestId: string,
  bookingId: string
) {
  const admin = createAdminClient();
  const { data: reqRow } = await admin
    .from("smart_match_requests" as never)
    .select("is_anonymous_mode, candidate_alias, shared_document_ids, redacted_resume_path")
    .eq("id", requestId)
    .maybeSingle();

  const ext = reqRow as {
    is_anonymous_mode?: boolean;
    candidate_alias?: string | null;
    shared_document_ids?: string[];
    redacted_resume_path?: string | null;
  } | null;

  if (ext?.is_anonymous_mode) {
    await admin
      .from("bookings")
      .update({
        is_anonymous_mode: true,
        candidate_alias: ext.candidate_alias || makeCandidateAlias(bookingId),
        shared_document_ids: ext.shared_document_ids || [],
        redacted_resume_path: ext.redacted_resume_path || null,
      } as never)
      .eq("id", bookingId);
  }
}
