"use client";

import * as React from "react";
import { StudentModal } from "../ui/StudentModal";
import { AnonymousModeGuide } from "../AnonymousModeGuide";
import { ClipboardCheck, AlertTriangle, Loader2, ShieldAlert } from "lucide-react";

export interface PrepBriefModalProps {
  open: boolean;
  onClose: () => void;
  bookingId: string;
  bookingRef: string;
  serviceCode: string;
  isAnonymousMode?: boolean;
  candidateAlias?: string | null;
  initialBrief?: {
    targetRole: string;
    topQuestions: string[];
    serviceSpecificAnswers: Record<string, string>;
    status: string;
    exceptionReason?: string | null;
  } | null;
  onSaved: () => Promise<void> | void;
}

const SERVICE_SPECIFIC_QUESTIONS: Record<string, { key: string; label: string; placeholder: string }> = {
  S01: {
    key: "targetCompanies",
    label: "Target Companies / Job Links",
    placeholder: "e.g., Razorpay SDE-2, Flipkart, Swiggy backend roles",
  },
  S02: {
    key: "targetJdKeywords",
    label: "Paste Target Job Description Snippet or Key Role",
    placeholder: "e.g., Distributed systems, Go/Java, Kafka, 2+ YoE...",
  },
  S03: {
    key: "recruiterGoal",
    label: "Primary LinkedIn Inbound Goal",
    placeholder: "e.g., Attract Tier-1 hiring managers for PM roles in Bengaluru",
  },
  S04: {
    key: "primaryRepoUrl",
    label: "Top 1–2 Repositories / Case Study URLs to Audit",
    placeholder: "https://github.com/...",
  },
  S05: {
    key: "storyFocus",
    label: "Behavioral Competencies You Want Tested",
    placeholder: "e.g., Conflict resolution, leading without authority, ambiguity",
  },
  S06: {
    key: "focusRound",
    label: "Focus Round (DSA / HLD / LLD) & Current Bottleneck",
    placeholder: "e.g., HLD caching & sharding bottlenecks at L4/SDE-2",
  },
};

export function PrepBriefModal({
  open,
  onClose,
  bookingId,
  bookingRef,
  serviceCode,
  isAnonymousMode,
  candidateAlias,
  initialBrief,
  onSaved,
}: PrepBriefModalProps) {
  const [targetRole, setTargetRole] = React.useState("");
  const [q1, setQ1] = React.useState("");
  const [q2, setQ2] = React.useState("");
  const [serviceAnswer, setServiceAnswer] = React.useState("");
  const [exceptionMode, setExceptionMode] = React.useState(false);
  const [exceptionReason, setExceptionReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [errMsg, setErrMsg] = React.useState<string | null>(null);
  const [piiWarning, setPiiWarning] = React.useState<string | null>(null);

  const svcQuestion =
    SERVICE_SPECIFIC_QUESTIONS[serviceCode] || {
      key: "contextSummary",
      label: "Background Context & Current Bottleneck",
      placeholder: "Summarize what you want resolved in this session...",
    };

  React.useEffect(() => {
    if (!open) return;
    setTargetRole(initialBrief?.targetRole || "");
    setQ1(initialBrief?.topQuestions?.[0] || "");
    setQ2(initialBrief?.topQuestions?.[1] || "");
    setServiceAnswer(initialBrief?.serviceSpecificAnswers?.[svcQuestion.key] || "");
    setExceptionReason(initialBrief?.exceptionReason || "");
    setExceptionMode(false);
    setErrMsg(null);
    setPiiWarning(null);
  }, [open, initialBrief, svcQuestion.key]);

  const handleSaveBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setPiiWarning(null);
    setBusy(true);
    try {
      const questions = [q1.trim(), q2.trim()].filter(Boolean);
      const res = await fetch(`/api/bookings/${bookingId}/prep-brief`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: targetRole.trim(),
          topQuestions: questions,
          serviceSpecificAnswers: serviceAnswer.trim()
            ? { [svcQuestion.key]: serviceAnswer.trim() }
            : {},
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Could not save Pre-Session Brief.");
      if (json.privacyAlert?.hasSensitivePii) {
        setPiiWarning(
          json.privacyAlert.findings.map((f: { advice: string }) => f.advice).join(" ")
        );
      }
      await onSaved();
      if (!json.privacyAlert?.hasSensitivePii) {
        onClose();
      }
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : "Failed to save brief.");
    } finally {
      setBusy(false);
    }
  };

  const handleRequestException = async () => {
    setErrMsg(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/prep-brief/exception`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: exceptionReason.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Could not record exception.");
      await onSaved();
      onClose();
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : "Failed to record exception.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <StudentModal
      open={open}
      onClose={onClose}
      title={`Zero-Waste Pre-Session Brief · ${bookingRef}`}
      subtitle="Completing your brief prepares your mentor beforehand and unlocks Meet entry at T-10m (paid bookings are never auto-cancelled)."
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 cursor-pointer"
          >
            Close
          </button>
          {exceptionMode ? (
            <button
              type="button"
              disabled={busy || exceptionReason.trim().length < 8}
              onClick={handleRequestException}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Submit Exception Unlock
            </button>
          ) : (
            <button
              type="submit"
              form="prep-brief-form"
              disabled={busy || !targetRole.trim() || !q1.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-50 cursor-pointer"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Brief &amp; Unlock Meet Gate
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4 text-xs">
        {isAnonymousMode && (
          <AnonymousModeGuide
            variant="brief"
            candidateAlias={candidateAlias}
            compact
          />
        )}
        {errMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errMsg}</span>
          </div>
        )}

        {piiWarning && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <p className="font-bold">Privacy Alert Detected</p>
              <p>{piiWarning}</p>
            </div>
          </div>
        )}

        {!exceptionMode ? (
          <form id="prep-brief-form" onSubmit={handleSaveBrief} className="space-y-3.5">
            <div>
              <label className="font-bold text-zinc-900 block mb-1">
                1. Target Role &amp; Experience Band *
              </label>
              <input
                type="text"
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g., Backend Engineer (SDE-2, 2.5 YoE) targeting FinTech GCCs"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="font-bold text-zinc-900 block mb-1">
                2. Top Question #1 for Mentor *
              </label>
              <input
                type="text"
                required
                value={q1}
                onChange={(e) => setQ1(e.target.value)}
                placeholder="Specific blocker or trade-off you want answered first..."
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="font-bold text-zinc-900 block mb-1">
                3. Top Question #2 (Optional)
              </label>
              <input
                type="text"
                value={q2}
                onChange={(e) => setQ2(e.target.value)}
                placeholder="Second most important question..."
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="font-bold text-zinc-900 block mb-1">
                4. {svcQuestion.label}
              </label>
              <textarea
                rows={2}
                value={serviceAnswer}
                onChange={(e) => setServiceAnswer(e.target.value)}
                placeholder={svcQuestion.placeholder}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs"
              />
            </div>

            <div className="pt-1 flex items-center justify-between text-[11px] text-zinc-500">
              <span className="inline-flex items-center gap-1">
                <ClipboardCheck className="h-3.5 w-3.5 text-emerald-600" />
                Editable anytime before session start.
              </span>
              <button
                type="button"
                onClick={() => setExceptionMode(true)}
                className="text-amber-700 font-semibold hover:underline cursor-pointer"
              >
                Can&apos;t fill right now? Request Exception
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <p className="text-zinc-600">
              Your paid booking is always protected. If you need an urgent exception to unlock Meet
              access at T-10m without completing the full brief, explain briefly below:
            </p>
            <textarea
              rows={3}
              value={exceptionReason}
              onChange={(e) => setExceptionReason(e.target.value)}
              placeholder="e.g., Live screen-share walkthrough of confidential work codebase..."
              className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => setExceptionMode(false)}
              className="text-xs font-semibold text-[#6366F1] hover:underline cursor-pointer"
            >
              ← Back to Pre-Session Brief form
            </button>
          </div>
        )}
      </div>
    </StudentModal>
  );
}
