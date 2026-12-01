"use client";

import * as React from "react";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  FileText,
  ExternalLink,
  AlertCircle,
  Loader2,
  MessageSquarePlus,
  Ban,
  RotateCcw,
  Scale,
  History,
  RefreshCw,
} from "lucide-react";

interface ApplicationRow {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  current_employer: string;
  job_title: string;
  years_of_experience: number;
  linkedin_url: string | null;
  work_email: string | null;
  work_email_verified: boolean | null;
  employment_type: string | null;
  requested_services: string[];
  domains: string[];
  status: string;
  rejection_reason: string | null;
  reviewer_notes: string | null;
  internal_notes: string | null;
  more_info_requested_message: string | null;
  created_at: string;
}

interface MentorProfileRow {
  id: string;
  verification_status: string;
  account_status: string;
  approved_services: string[];
  verified_domain: string | null;
  verification_method: string | null;
}

interface DocumentRow {
  id: string;
  mentor_id: string;
  document_category: string;
  document_type: string;
  original_file_name: string;
  mime_type: string;
  file_size_bytes: number;
  masked_identifier: string | null;
  status: string;
  uploaded_at: string;
}

interface AssessmentRow {
  id: string;
  mentor_id: string;
  service_code: string;
  attempt_number: number;
  status: string;
  total_score: number | null;
  challenger_score: number | null;
  coaching_score: number | null;
  alignment_score: number | null;
  critical_gates_passed: boolean;
  evaluator_feedback: Record<string, unknown>;
  question_transcripts: Array<Record<string, unknown>>;
  created_at: string;
}

interface AppealRow {
  id: string;
  assessment_id: string;
  mentor_id: string;
  service_code: string;
  reason: string;
  supporting_notes: string | null;
  status: string;
  reviewer_notes: string | null;
  created_at: string;
}

interface VerificationEventRow {
  id: string;
  mentor_id: string;
  actor_role: string;
  event_type: string;
  new_status: string | null;
  notes: string | null;
  is_internal: boolean;
  created_at: string;
}

export default function AdminVerificationPage() {
  const [tab, setTab] = React.useState<"pedigree" | "qualification" | "appeals">(
    "pedigree"
  );
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [loading, setLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = React.useState<string | null>(null);
  const [mutatingKey, setMutatingKey] = React.useState<string | null>(null);

  const [applications, setApplications] = React.useState<ApplicationRow[]>([]);
  const [mentorProfiles, setMentorProfiles] = React.useState<MentorProfileRow[]>([]);
  const [documents, setDocuments] = React.useState<DocumentRow[]>([]);
  const [assessments, setAssessments] = React.useState<AssessmentRow[]>([]);
  const [appeals, setAppeals] = React.useState<AppealRow[]>([]);
  const [events, setEvents] = React.useState<VerificationEventRow[]>([]);
  const [hasServiceRoleKey, setHasServiceRoleKey] = React.useState<boolean>(true);

  const [selectedMentorId, setSelectedMentorId] = React.useState<string | null>(
    null
  );
  const [reviewerNotes, setReviewerNotes] = React.useState("");
  const [internalNotes, setInternalNotes] = React.useState("");
  const [signedDocPreview, setSignedDocPreview] = React.useState<{
    name: string;
    url: string;
  } | null>(null);

  const loadQueue = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/verification");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to fetch verification queue.");
      }
      setApplications(data.applications || []);
      setMentorProfiles(data.mentorProfiles || []);
      setDocuments(data.documents || []);
      setAssessments(data.assessments || []);
      setAppeals(data.appeals || []);
      setEvents(data.events || []);
      setHasServiceRoleKey(Boolean(data.hasServiceRoleKey));
      if (!selectedMentorId && data.applications?.length > 0) {
        setSelectedMentorId(data.applications[0].user_id);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load queue.");
    } finally {
      setLoading(false);
    }
  }, [selectedMentorId]);

  React.useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const mpMap = React.useMemo(() => {
    const map = new Map<string, MentorProfileRow>();
    mentorProfiles.forEach((m) => map.set(m.id, m));
    return map;
  }, [mentorProfiles]);

  const appNameMap = React.useMemo(() => {
    const map = new Map<string, string>();
    applications.forEach((a) => map.set(a.user_id, a.full_name));
    return map;
  }, [applications]);

  const filteredApplications = React.useMemo(() => {
    if (statusFilter === "all") return applications;
    if (statusFilter === "pending_queue") {
      return applications.filter(
        (a) => a.status === "pending" || a.status === "in_review"
      );
    }
    return applications.filter((a) => a.status === statusFilter);
  }, [applications, statusFilter]);

  const selectedApp = React.useMemo(
    () => applications.find((a) => a.user_id === selectedMentorId) || null,
    [applications, selectedMentorId]
  );

  const selectedMentorDocs = React.useMemo(
    () => documents.filter((d) => d.mentor_id === selectedMentorId),
    [documents, selectedMentorId]
  );

  const selectedMentorEvents = React.useMemo(
    () => events.filter((e) => e.mentor_id === selectedMentorId),
    [events, selectedMentorId]
  );

  const handleOpenSignedDoc = async (doc: DocumentRow) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/verification?signedDocId=${doc.id}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not sign document URL.");
      }
      setSignedDocPreview({ name: doc.original_file_name, url: data.signedUrl });
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to inspect document."
      );
    }
  };

  const runVerificationAction = async (mentorId: string, action: string) => {
    setMutatingKey(`${mentorId}:${action}`);
    setErrorMsg(null);
    setBannerMsg(null);
    try {
      const res = await fetch("/api/admin/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "mentor_verification",
          mentorId,
          action,
          reviewerNotes: reviewerNotes.trim() || undefined,
          internalNotes: internalNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Action failed.");
      setBannerMsg(`Action "${action}" committed successfully.`);
      setReviewerNotes("");
      setInternalNotes("");
      await loadQueue();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setMutatingKey(null);
    }
  };

  const runQualificationDecision = async (
    assessment: AssessmentRow,
    decision: "approve" | "reject" | "allow_retake"
  ) => {
    setMutatingKey(`${assessment.id}:${decision}`);
    setErrorMsg(null);
    setBannerMsg(null);
    try {
      const res = await fetch("/api/admin/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "service_qualification",
          mentorId: assessment.mentor_id,
          serviceCode: assessment.service_code,
          assessmentId: assessment.id,
          decision,
          reviewerNotes: reviewerNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to review qualification.");
      setBannerMsg(
        `Qualification ${decision} recorded for ${assessment.service_code}.`
      );
      await loadQueue();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update.");
    } finally {
      setMutatingKey(null);
    }
  };

  const runAppealDecision = async (
    appeal: AppealRow,
    decision: "approved" | "rejected"
  ) => {
    setMutatingKey(`${appeal.id}:${decision}`);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "appeal_decision",
          appealId: appeal.id,
          decision,
          reviewerNotes:
            reviewerNotes.trim() ||
            (decision === "approved"
              ? "Appeal accepted — immediate retake granted."
              : "Original scoring upheld."),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Appeal update failed.");
      setBannerMsg(`Appeal marked ${decision}.`);
      await loadQueue();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Appeal update failed.");
    } finally {
      setMutatingKey(null);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 text-[#171717]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#e7e7eb] rounded-2xl p-6 shadow-2xs">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5145cd]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Trust &amp; Safety Operations</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight mt-1">
            Mentor Verification &amp; Qualification Desk
          </h1>
          <p className="text-xs text-[#66666f] mt-1">
            Audit corporate credentials, inspect signed Storage proofs, review 70–84% AI assessments, and resolve mentor appeals.
          </p>
        </div>

        <button
          type="button"
          onClick={loadQueue}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#e7e7eb] bg-[#fafafc] hover:bg-white text-xs font-bold cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Queue
        </button>
      </div>

      {!hasServiceRoleKey && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            <code>SUPABASE_SERVICE_ROLE_KEY</code> is not set in server env — admin signed URL generation for cross-user private documents requires the service role key.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {bannerMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setTab("pedigree")}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === "pedigree"
              ? "bg-[#5145cd] text-white"
              : "bg-white border border-[#e7e7eb] text-[#66666f]"
          }`}
        >
          Pedigree Dossiers ({applications.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("qualification")}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === "qualification"
              ? "bg-[#5145cd] text-white"
              : "bg-white border border-[#e7e7eb] text-[#66666f]"
          }`}
        >
          AI Qualification Queue (
          {assessments.filter((a) => a.status === "review_required").length}{" "}
          review)
        </button>
        <button
          type="button"
          onClick={() => setTab("appeals")}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === "appeals"
              ? "bg-[#5145cd] text-white"
              : "bg-white border border-[#e7e7eb] text-[#66666f]"
          }`}
        >
          Qualification Appeals (
          {appeals.filter((a) => a.status === "pending").length} open)
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-[#e7e7eb] rounded-2xl p-12 flex flex-col items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#5145cd] mb-2" />
          <span className="text-xs text-[#66666f] font-mono">
            Loading verification records...
          </span>
        </div>
      ) : tab === "pedigree" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Dossier List */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-xl border border-[#e7e7eb]">
              {[
                { key: "all", label: "All" },
                { key: "pending_queue", label: "Pending / Review" },
                { key: "approved", label: "Approved" },
                { key: "rejected", label: "Rejected" },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    statusFilter === f.key
                      ? "bg-[#5145cd] text-white"
                      : "text-[#66666f] hover:text-[#171717]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredApplications.length === 0 ? (
              <div className="bg-white border border-[#e7e7eb] rounded-2xl p-8 text-center text-xs text-[#66666f]">
                No mentor applications match this filter.
              </div>
            ) : (
              filteredApplications.map((app) => {
                const mp = mpMap.get(app.user_id);
                const selected = selectedMentorId === app.user_id;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setSelectedMentorId(app.user_id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                      selected
                        ? "bg-white border-[#5145cd] shadow-xs"
                        : "bg-white border-[#e7e7eb] hover:border-[#5145cd]/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-[#171717]">
                          {app.full_name}
                        </div>
                        <div className="text-xs text-[#66666f]">
                          {app.job_title} • {app.current_employer} ({app.years_of_experience} YoE)
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          app.status === "approved"
                            ? "bg-emerald-50 text-[#16834a]"
                            : app.status === "rejected"
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {app.status}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                      <span className="px-2 py-0.5 rounded bg-[#fafafc] border border-[#e7e7eb] font-mono">
                        {app.employment_type === "employed" ? "Work Email" : "Documentary"}
                      </span>
                      {mp?.account_status && mp.account_status !== "active" && (
                        <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 font-bold uppercase">
                          Standing: {mp.account_status}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Detail Inspector */}
          <div className="lg:col-span-7">
            {!selectedApp ? (
              <div className="bg-white border border-[#e7e7eb] rounded-2xl p-10 text-center text-xs text-[#66666f]">
                Select a mentor dossier from the left queue to inspect credentials and documents.
              </div>
            ) : (
              <div className="bg-white border border-[#e7e7eb] rounded-2xl p-6 space-y-5 shadow-2xs">
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#e7e7eb]">
                  <div>
                    <h2 className="text-lg font-extrabold">{selectedApp.full_name}</h2>
                    <p className="text-xs text-[#66666f]">
                      {selectedApp.email} • {selectedApp.job_title} @{" "}
                      {selectedApp.current_employer} ({selectedApp.years_of_experience} YoE)
                    </p>
                    {selectedApp.work_email && (
                      <p className="text-xs mt-1">
                        Work Email:{" "}
                        <span className="font-mono font-semibold">
                          {selectedApp.work_email}
                        </span>{" "}
                        ({selectedApp.work_email_verified ? "OTP Verified" : "Unverified"})
                      </p>
                    )}
                    {selectedApp.linkedin_url && (
                      <a
                        href={selectedApp.linkedin_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#5145cd] hover:underline mt-1"
                      >
                        LinkedIn Profile <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-bold">
                      Standing: {mpMap.get(selectedApp.user_id)?.account_status || "active"}
                    </div>
                    <div className="text-[#66666f]">
                      Services: {selectedApp.requested_services?.join(", ") || "None"}
                    </div>
                  </div>
                </div>

                {/* Documents */}
                <div className="space-y-2">
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#5145cd]" />
                    Uploaded Verification Documents ({selectedMentorDocs.length})
                  </div>
                  {selectedMentorDocs.length === 0 ? (
                    <p className="text-xs text-[#66666f] bg-[#fafafc] p-3 rounded-xl border border-[#e7e7eb]">
                      No verification documents uploaded yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedMentorDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-xs"
                        >
                          <div>
                            <div className="font-bold">{doc.original_file_name}</div>
                            <div className="text-[11px] text-[#66666f]">
                              {doc.document_category} • {Math.round(doc.file_size_bytes / 1024)} KB • Status: {doc.status}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenSignedDoc(doc)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-[#e7e7eb] font-bold text-[#5145cd] hover:bg-[#5145cd]/5 cursor-pointer"
                          >
                            Inspect File
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {signedDocPreview && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex items-center justify-between">
                      <span>Signed URL generated for {signedDocPreview.name} (expires in 5m)</span>
                      <a
                        href={signedDocPreview.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-[#5145cd] underline inline-flex items-center gap-1"
                      >
                        Open Securely <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                {/* Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold mb-1">
                      Mentor-Facing Review / More-Info Note
                    </label>
                    <textarea
                      rows={2}
                      value={reviewerNotes}
                      onChange={(e) => setReviewerNotes(e.target.value)}
                      placeholder="Visible to mentor on Verification status card..."
                      className="w-full p-2.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">
                      Internal Compliance Note (Hidden from Mentor)
                    </label>
                    <textarea
                      rows={2}
                      value={internalNotes}
                      onChange={(e) => setInternalNotes(e.target.value)}
                      placeholder="Audit trail note visible only to admins..."
                      className="w-full p-2.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-xs"
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    disabled={Boolean(mutatingKey)}
                    onClick={() => runVerificationAction(selectedApp.user_id, "approve")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16834a] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve Pedigree
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(mutatingKey)}
                    onClick={() =>
                      runVerificationAction(selectedApp.user_id, "request_more_info")
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" /> Request More Info
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(mutatingKey)}
                    onClick={() => runVerificationAction(selectedApp.user_id, "reject")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(mutatingKey)}
                    onClick={() => runVerificationAction(selectedApp.user_id, "suspend")}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-bold cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" /> Suspend
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(mutatingKey)}
                    onClick={() => runVerificationAction(selectedApp.user_id, "reinstate")}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e7e7eb] text-[#171717] text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reinstate
                  </button>
                </div>

                {/* Audit Timeline */}
                <div className="pt-4 border-t border-[#e7e7eb] space-y-2">
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#5145cd]" />
                    Verification Audit History
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {selectedMentorEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-2.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-[11px] flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-bold">{ev.event_type}</span>
                          {ev.is_internal && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 text-[9px] font-bold">
                              INTERNAL
                            </span>
                          )}
                          {ev.notes && <span className="text-[#66666f]"> — {ev.notes}</span>}
                        </div>
                        <span className="text-[#66666f] whitespace-nowrap font-mono text-[10px]">
                          {new Date(ev.created_at).toLocaleDateString("en-IN")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : tab === "qualification" ? (
        <div className="space-y-4">
          {assessments.length === 0 ? (
            <div className="bg-white border border-[#e7e7eb] rounded-2xl p-10 text-center text-xs text-[#66666f]">
              No AI qualification assessments submitted yet.
            </div>
          ) : (
            assessments.map((a) => (
              <div
                key={a.id}
                className="bg-white border border-[#e7e7eb] rounded-2xl p-5 space-y-3 shadow-2xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#5145cd]/10 text-[#5145cd] font-mono text-xs font-bold">
                        {a.service_code}
                      </span>
                      <span className="font-bold text-sm">
                        {appNameMap.get(a.mentor_id) || a.mentor_id.slice(0, 8)}
                      </span>
                      <span className="text-xs text-[#66666f]">
                        Attempt #{a.attempt_number}
                      </span>
                    </div>
                    <div className="text-xs text-[#66666f] mt-1">
                      Total: <strong>{a.total_score ?? 0}%</strong> • Challenger:{" "}
                      {a.challenger_score ?? 0}/5 • Coaching:{" "}
                      {a.coaching_score ?? 0}/5 • Alignment:{" "}
                      {a.alignment_score ?? 0}/5 • Gates:{" "}
                      {a.critical_gates_passed ? "Passed" : "Failed"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                        a.status === "passed"
                          ? "bg-emerald-50 text-[#16834a]"
                          : a.status === "review_required"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {a.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => runQualificationDecision(a, "approve")}
                      className="px-3 py-1.5 rounded-lg bg-[#16834a] text-white text-xs font-bold cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => runQualificationDecision(a, "allow_retake")}
                      className="px-3 py-1.5 rounded-lg bg-[#5145cd] text-white text-xs font-bold cursor-pointer"
                    >
                      Allow Retake
                    </button>
                    <button
                      type="button"
                      onClick={() => runQualificationDecision(a, "reject")}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {appeals.length === 0 ? (
            <div className="bg-white border border-[#e7e7eb] rounded-2xl p-10 text-center text-xs text-[#66666f]">
              No assessment appeals open.
            </div>
          ) : (
            appeals.map((ap) => (
              <div
                key={ap.id}
                className="bg-white border border-[#e7e7eb] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Scale className="w-4 h-4 text-[#5145cd]" />
                    <span className="font-bold text-sm">
                      {appNameMap.get(ap.mentor_id) || ap.mentor_id.slice(0, 8)} •{" "}
                      {ap.service_code}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold uppercase">
                      {ap.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#171717]">{ap.reason}</p>
                  {ap.supporting_notes && (
                    <p className="text-[11px] text-[#66666f]">{ap.supporting_notes}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => runAppealDecision(ap, "approved")}
                    className="px-3.5 py-2 rounded-xl bg-[#16834a] text-white text-xs font-bold cursor-pointer"
                  >
                    Approve Retake
                  </button>
                  <button
                    type="button"
                    onClick={() => runAppealDecision(ap, "rejected")}
                    className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Uphold Score
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
