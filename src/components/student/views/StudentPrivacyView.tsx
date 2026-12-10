"use client";

import * as React from "react";
import {
  ShieldCheck,
  Lock,
  Eye,
  Trash2,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Sparkles,
} from "lucide-react";
import { MotionCard } from "@/components/ui/motion";

interface StudentDocRow {
  id: string;
  doc_type: string;
  title: string;
  storage_path: string;
  retention_expires_at: string | null;
  legal_hold: boolean;
  legal_hold_reason: string | null;
  created_at: string;
}

interface GrantRow {
  id: string;
  booking_id: string;
  booking_ref: string | null;
  service_code: string | null;
  booking_status: string | null;
  mentor_name: string;
  is_active: boolean;
  revoked_at: string | null;
  created_at: string;
}

interface AccessLogRow {
  id: string;
  booking_id: string;
  accessor_name: string;
  accessor_role: string;
  access_kind: string;
  accessed_at: string;
}

interface ConsentState {
  allow_ai_career_assistant: boolean;
  allow_ai_comm_safety: boolean;
  allow_mentor_doc_sharing: boolean;
  retention_days: number;
}

export function StudentPrivacyView({
  onToast,
}: {
  onToast?: (t: { tone: "success" | "info" | "warning" | "danger"; title: string; detail?: string }) => void;
}) {
  const [loading, setLoading] = React.useState(true);
  const [savingConsent, setSavingConsent] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [documents, setDocuments] = React.useState<StudentDocRow[]>([]);
  const [grants, setGrants] = React.useState<GrantRow[]>([]);
  const [accessLogs, setAccessLogs] = React.useState<AccessLogRow[]>([]);
  const [consents, setConsents] = React.useState<ConsentState>({
    allow_ai_career_assistant: true,
    allow_ai_comm_safety: true,
    allow_mentor_doc_sharing: true,
    retention_days: 180,
  });
  const [legalHoldStatus, setLegalHoldStatus] = React.useState<{
    hasLegalOrEscrowHold: boolean;
    reason: string | null;
  }>({ hasLegalOrEscrowHold: false, reason: null });

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/student/privacy-centre", { cache: "no-store" });
      const json = await res.json();
      if (res.ok) {
        setDocuments(json.documents || []);
        setGrants(json.grants || []);
        setAccessLogs(json.accessLogs || []);
        if (json.consents) {
          setConsents({
            allow_ai_career_assistant: json.consents.allow_ai_career_assistant !== false,
            allow_ai_comm_safety: json.consents.allow_ai_comm_safety !== false,
            allow_mentor_doc_sharing: json.consents.allow_mentor_doc_sharing !== false,
            retention_days: Number(json.consents.retention_days ?? 180),
          });
        }
        if (json.legalHoldStatus) {
          setLegalHoldStatus(json.legalHoldStatus);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateConsents = async (next: ConsentState) => {
    setConsents(next);
    setSavingConsent(true);
    try {
      const res = await fetch("/api/student/privacy-centre", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_consents",
          allowAiCareerAssistant: next.allow_ai_career_assistant,
          allowAiCommSafety: next.allow_ai_comm_safety,
          allowMentorDocSharing: next.allow_mentor_doc_sharing,
          retentionDays: next.retention_days,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        onToast?.({ tone: "danger", title: "Consent Update Failed", detail: j.error });
        return;
      }
      onToast?.({
        tone: "success",
        title: "DPDP Privacy Preferences Updated",
        detail: "AI & retention controls saved immediately.",
      });
    } finally {
      setSavingConsent(false);
    }
  };

  const toggleGrant = async (bookingId: string, nextActive: boolean) => {
    setBusyId(bookingId);
    try {
      const res = await fetch("/api/student/privacy-centre", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_grant",
          bookingId,
          isActive: nextActive,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        onToast?.({ tone: "danger", title: "Permission Update Failed", detail: json.error });
        return;
      }
      setGrants((prev) =>
        prev.map((g) => (g.booking_id === bookingId ? { ...g, is_active: nextActive } : g))
      );
      onToast?.({
        tone: nextActive ? "success" : "warning",
        title: nextActive ? "Mentor Access Granted" : "Mentor Document Access Revoked",
        detail: nextActive
          ? "Booked mentor can now inspect shared documents for this booking."
          : "Mentor access is now blocked (`403`) immediately.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const deleteDocument = async (documentId: string) => {
    setBusyId(documentId);
    try {
      const res = await fetch("/api/student/privacy-centre", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_document", documentId }),
      });
      const json = await res.json();
      if (!res.ok) {
        onToast?.({
          tone: "warning",
          title: "Deletion Blocked by Retention Lock",
          detail: json.error,
        });
        return;
      }
      setDocuments((prev) => prev.filter((d) => d.id !== documentId));
      onToast?.({
        tone: "success",
        title: "Document Purged",
        detail: "Removed from your active DreamX vault.",
      });
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-zinc-500 text-sm gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-[#6366F1]" />
        Loading DPDP Privacy &amp; Data Control Centre...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-[#4F46E5]">
            <ShieldCheck className="h-3.5 w-3.5" />
            DPDP Act Compliance &amp; Vault Controls
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-zinc-900 mt-1.5">
            Privacy &amp; Data Control Centre
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600">
            Control which mentors can inspect your resume per booking, review access logs, set auto-deletion windows, and manage AI processing consents.
          </p>
        </div>
        {savingConsent && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Saving preferences...
          </span>
        )}
      </div>

      {legalHoldStatus.hasLegalOrEscrowHold && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-950">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Active Legal / Escrow Retention Notice</p>
            <p className="mt-0.5 text-amber-900">
              {legalHoldStatus.reason} Statutory payment audit records and active dispute evidence cannot be prematurely purged while a case or escrow window is active.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* DPDP AI & Retention Consents */}
        <MotionCard className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
            <h3 className="text-sm font-bold text-zinc-900">
              AI Processing &amp; Retention Consents
            </h3>
          </div>

          <div className="space-y-3">
            <label className="flex items-start justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 cursor-pointer">
              <div>
                <p className="text-xs font-bold text-zinc-900">
                  AI Career Improvement &amp; Chat Assistant
                </p>
                <p className="text-[11px] text-zinc-600 mt-0.5">
                  Allows DreamX AI to convert session weaknesses into Journey micro-tasks using PII-stripped career context (never email/phone/payment data).
                </p>
              </div>
              <input
                type="checkbox"
                checked={consents.allow_ai_career_assistant}
                onChange={(e) =>
                  void updateConsents({
                    ...consents,
                    allow_ai_career_assistant: e.target.checked,
                  })
                }
                className="mt-1 accent-[#6366F1] h-4 w-4"
              />
            </label>

            <label className="flex items-start justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 cursor-pointer">
              <div>
                <p className="text-xs font-bold text-zinc-900">
                  AI Communication Safety &amp; SLA Monitoring
                </p>
                <p className="text-[11px] text-zinc-600 mt-0.5">
                  Scans booking threads for response SLA delays, unanswered questions, and off-platform payment risks (human review required for all alerts).
                </p>
              </div>
              <input
                type="checkbox"
                checked={consents.allow_ai_comm_safety}
                onChange={(e) =>
                  void updateConsents({
                    ...consents,
                    allow_ai_comm_safety: e.target.checked,
                  })
                }
                className="mt-1 accent-[#6366F1] h-4 w-4"
              />
            </label>

            <label className="flex items-start justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 cursor-pointer">
              <div>
                <p className="text-xs font-bold text-zinc-900">
                  Allow Global Mentor Document Sharing
                </p>
                <p className="text-[11px] text-zinc-600 mt-0.5">
                  Master switch for booked mentor resume access. Turning OFF blocks all mentor signed-URL access immediately.
                </p>
              </div>
              <input
                type="checkbox"
                checked={consents.allow_mentor_doc_sharing}
                onChange={(e) =>
                  void updateConsents({
                    ...consents,
                    allow_mentor_doc_sharing: e.target.checked,
                  })
                }
                className="mt-1 accent-[#6366F1] h-4 w-4"
              />
            </label>

            <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-zinc-500" />
                  Document Auto-Purge Window
                </p>
                <p className="text-[11px] text-zinc-600">
                  Scheduled retention horizon for uploaded resumes and redacted copies.
                </p>
              </div>
              <select
                value={consents.retention_days}
                onChange={(e) =>
                  void updateConsents({
                    ...consents,
                    retention_days: Number(e.target.value),
                  })
                }
                className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-900"
              >
                <option value={30}>30 Days</option>
                <option value={90}>90 Days</option>
                <option value={180}>180 Days</option>
                <option value={365}>365 Days</option>
              </select>
            </div>
          </div>
        </MotionCard>

        {/* Per-Booking Mentor Document Access Grants */}
        <MotionCard className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#6366F1]" />
              <h3 className="text-sm font-bold text-zinc-900">
                Per-Booking Document Access Permissions
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-zinc-500">
              {grants.length} booking(s)
            </span>
          </div>

          {grants.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500">
              No mentor-assigned bookings yet. Access permissions appear automatically when a session is booked.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {grants.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-zinc-900 truncate">
                      {g.booking_ref || g.booking_id.slice(0, 8)} · {g.service_code || "Session"}
                    </p>
                    <p className="text-[11px] text-zinc-500 truncate">
                      Mentor: {g.mentor_name} · Status: {g.booking_status}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === g.booking_id}
                    onClick={() => void toggleGrant(g.booking_id, !g.is_active)}
                    className={`tactile shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors ${
                      g.is_active
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
                        : "bg-rose-50 text-rose-800 border border-rose-200 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200"
                    }`}
                  >
                    {busyId === g.booking_id
                      ? "Updating..."
                      : g.is_active
                      ? "Active · Click to Revoke"
                      : "Revoked · Click to Grant"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </MotionCard>
      </div>

      {/* Stored Documents & Retention */}
      <MotionCard className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-zinc-700" />
          <h3 className="text-sm font-bold text-zinc-900">
            Stored Documents &amp; Scheduled Deletion Dates
          </h3>
        </div>
        {documents.length === 0 ? (
          <p className="text-xs text-zinc-500 py-3">
            No private documents registered in vault yet. Upload your resume in Profile &amp; Settings to track retention dates.
          </p>
        ) : (
          <div className="space-y-2">
            {documents.map((d) => (
              <div
                key={d.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-zinc-200 px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-zinc-900">
                    {d.title}{" "}
                    <span className="ml-1.5 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600">
                      {d.doc_type}
                    </span>
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Scheduled Auto-Deletion:{" "}
                    {d.retention_expires_at
                      ? new Date(d.retention_expires_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "Default 180 days"}
                    {d.legal_hold && (
                      <span className="ml-2 text-amber-700 font-semibold">
                        · Legal Hold: {d.legal_hold_reason || "Dispute Preservation"}
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={() => void deleteDocument(d.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Purge Document
                </button>
              </div>
            ))}
          </div>
        )}
      </MotionCard>

      {/* Document Access Audit Log */}
      <MotionCard className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-[#6366F1]" />
            <h3 className="text-sm font-bold text-zinc-900">
              Document Access Audit Log
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Every signed URL access is logged
          </span>
        </div>

        {accessLogs.length === 0 ? (
          <p className="text-xs text-zinc-500 py-3">
            No mentor or reviewer has accessed your signed resume files yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500">
                  <th className="py-2 pr-3 font-semibold">Timestamp (IST)</th>
                  <th className="py-2 pr-3 font-semibold">Accessor</th>
                  <th className="py-2 pr-3 font-semibold">Role</th>
                  <th className="py-2 font-semibold">Access Kind</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {accessLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 text-zinc-700">
                      {new Date(log.accessed_at).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-2 pr-3 font-semibold text-zinc-900">
                      {log.accessor_name}
                    </td>
                    <td className="py-2 pr-3 capitalize text-zinc-600">{log.accessor_role}</td>
                    <td className="py-2 font-mono text-[11px] text-indigo-700">
                      {log.access_kind}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </MotionCard>
    </div>
  );
}
