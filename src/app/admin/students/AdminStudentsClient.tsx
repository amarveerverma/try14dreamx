"use client";

import * as React from "react";
import { ShieldCheck, Search, RefreshCw, X, Sparkles } from "lucide-react";
import { MotionCard } from "@/components/ui/motion";

interface StudentRow {
  id: string;
  shortId: string;
  fullName: string;
  email: string | null;
  collegeOrCompany: string;
  targetRole: string;
  segment: string;
  membershipPlan: string;
  membershipStatus: string;
  bookingsCount: number;
  readinessScore: number;
  readinessCoverage: number;
  accountStatus: string;
  aiOptIn: boolean;
  retentionDays: number;
}

const SEGMENTS = [
  { id: "student", label: "Student" },
  { id: "fresh_graduate", label: "Fresh graduate" },
  { id: "early_career", label: "Early career" },
  { id: "career_switcher", label: "Career switcher" },
];

export function AdminStudentsClient() {
  const [students, setStudents] = React.useState<StudentRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [query, setQuery] = React.useState("");
  const [selected, setSelected] = React.useState<StudentRow | null>(null);
  const [editSegment, setEditSegment] = React.useState("early_career");
  const [reason, setReason] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const loadStudents = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/students", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && Array.isArray(json.students)) {
        setStudents(json.students);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const filtered = students.filter(
    (s) =>
      !query.trim() ||
      s.fullName.toLowerCase().includes(query.toLowerCase()) ||
      s.shortId.toLowerCase().includes(query.toLowerCase()) ||
      s.collegeOrCompany.toLowerCase().includes(query.toLowerCase()) ||
      (s.email || "").toLowerCase().includes(query.toLowerCase())
  );

  const handleSaveSegment = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selected.id,
          segment: editSegment,
          reason: reason.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast(json.error || "Update failed.");
        return;
      }
      setToast("Updated student segment & appended audit_logs record.");
      setSelected(null);
      setReason("");
      await loadStudents();
    } finally {
      setSaving(false);
      window.setTimeout(() => setToast(null), 4000);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-7xl mx-auto">
      {/* DPDP Privacy Control Banner */}
      <div className="rounded-2xl border border-[#E9D5FF] bg-[#FAF5FF] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#1E1B2E]">
          <span className="rounded-full bg-[#F3E8FF] px-3 py-1 text-[10px] font-bold text-[#9333EA] uppercase">
            DPDP Act Privacy Control
          </span>
          <span>
            AI Assistant receives PII-stripped career context only · Document revocations enforce{" "}
            <code className="font-mono text-[#9333EA]">403</code> immediately · Legal/Dispute holds protected.
          </span>
        </div>
        <button
          type="button"
          onClick={() => void loadStudents()}
          className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#E9D5FF] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1B2E] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <Search className="h-4 w-4 text-[#9488A6] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search student by name, STU ID, college, or email..."
            className="w-full rounded-xl border border-[#F5DCE8] bg-white pl-9 pr-3 py-2 text-xs text-[#1E1B2E] focus:outline-none focus:border-[#EC4899]"
          />
        </div>
        <span className="text-xs font-mono text-[#9488A6]">
          {filtered.length} student record(s)
        </span>
      </div>

      {/* Data Table */}
      <MotionCard className="rounded-2xl bg-white border border-[#F5DCE8] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#FFF1F7] text-[10px] font-bold uppercase tracking-wider text-[#9488A6]">
                <th className="py-3 px-4">Candidate</th>
                <th className="py-3 px-4">Segment</th>
                <th className="py-3 px-4">Membership</th>
                <th className="py-3 px-4">8-Dim Readiness</th>
                <th className="py-3 px-4">Privacy / DPDP Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5DCE8]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#9488A6]">
                    Loading student cohorts &amp; readiness telemetry...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#9488A6]">
                    No matching students found.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FFF7FA] transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1E1B2E]">
                        {s.fullName}{" "}
                        <span className="font-mono text-[10px] text-[#DB2777]">· {s.shortId}</span>
                      </p>
                      <p className="text-[11px] font-mono text-[#9488A6]">
                        {s.collegeOrCompany} · {s.bookingsCount} booking(s)
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="rounded-full border border-[#F5DCE8] bg-[#FFF7FA] px-2.5 py-0.5 text-[11px] font-semibold text-[#5B536E] capitalize">
                        {s.segment.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          s.membershipPlan === "elite"
                            ? "bg-[#F3E8FF] text-[#9333EA]"
                            : s.membershipPlan === "pro"
                            ? "bg-[#FCE7F3] text-[#DB2777]"
                            : "bg-zinc-100 text-[#5B536E]"
                        }`}
                      >
                        {s.membershipPlan}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 min-w-[180px]">
                      <div className="space-y-1">
                        <span className="font-mono font-bold text-[#1E1B2E]">
                          {s.readinessScore}/100 ({s.readinessCoverage}/8 dims)
                        </span>
                        <div className="h-1.5 w-36 rounded-full bg-[#FCE7F3] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#EC4899] to-[#A855F7]"
                            style={{ width: `${Math.min(100, Math.max(4, s.readinessScore))}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          s.accountStatus !== "active"
                            ? "bg-red-100 text-red-700"
                            : s.aiOptIn
                            ? "bg-emerald-50 text-[#059669]"
                            : "bg-amber-50 text-[#D97706]"
                        }`}
                      >
                        {s.accountStatus !== "active"
                          ? s.accountStatus
                          : s.aiOptIn
                          ? `AI Opt-In · ${s.retentionDays}d Vault`
                          : `AI Opt-Out · ${s.retentionDays}d Vault`}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(s);
                          setEditSegment(s.segment);
                          setReason("");
                        }}
                        className="tactile rounded-full border border-[#FBCFE8] bg-white hover:bg-[#FFF1F7] px-3 py-1 text-[11px] font-bold text-[#DB2777] cursor-pointer"
                      >
                        Inspect / Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </MotionCard>

      {/* Slide-Over Inspector Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1B2E]/35 backdrop-blur-xs flex justify-end"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-md h-full bg-white border-l border-[#FBCFE8] p-6 overflow-y-auto space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#F5DCE8] pb-3">
              <div>
                <span className="font-mono text-[10px] font-bold text-[#DB2777]">
                  {selected.shortId}
                </span>
                <h3 className="text-base font-extrabold text-[#1E1B2E]">
                  {selected.fullName}
                </h3>
                <p className="text-xs text-[#5B536E]">{selected.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-[#5B536E] hover:bg-[#FFF1F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#FFF7FA] border border-[#F5DCE8] p-3.5 space-y-1 text-xs">
              <p className="font-bold text-[#1E1B2E] flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#059669]" />
                Historical Snapshot Integrity
              </p>
              <p className="text-[#5B536E]">
                Current Readiness: <strong>{selected.readinessScore}/100</strong> ({selected.readinessCoverage}/8 dimensions). Existing assessments remain immutable in history.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block font-bold text-[#1E1B2E]">
                Candidate Segment (PRD §8)
              </label>
              <select
                value={editSegment}
                onChange={(e) => setEditSegment(e.target.value)}
                className="w-full rounded-xl border border-[#F5DCE8] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B2E]"
              >
                {SEGMENTS.map((seg) => (
                  <option key={seg.id} value={seg.id}>
                    {seg.label}
                  </option>
                ))}
              </select>

              <label className="block font-bold text-[#1E1B2E] pt-1">
                Mandatory Reason Code / Note (PRD §15.2)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., SEGMENT_CORRECTION_BY_OPS (min 6 chars)"
                className="w-full rounded-xl border border-[#F5DCE8] bg-white px-3 py-2 text-xs font-mono"
              />

              <button
                type="button"
                disabled={saving || reason.trim().length < 6}
                onClick={() => void handleSaveSegment()}
                className="tactile w-full rounded-xl bg-gradient-to-r from-[#EC4899] to-[#A855F7] py-2.5 text-xs font-bold text-white shadow-pink-glow disabled:opacity-50 cursor-pointer"
              >
                {saving ? "Persisting & Auditing..." : "Save Segment Update"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-[#1E1B2E] text-white px-4 py-3 text-xs font-semibold shadow-xl border border-[#3B2F58]">
          <Sparkles className="h-4 w-4 text-[#F472B6]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
