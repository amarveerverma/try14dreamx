"use client";

import * as React from "react";
import { StatusBadge } from "../StatusBadge";
import {
  ActionPlanItem,
  SessionReport,
  getServiceById,
  getToneForStatus,
} from "../types";
import { ReportSavePayload } from "./SessionConsoleView";
import {
  FileCheck2,
  Clock,
  Save,
  Send,
  Plus,
  Trash2,
  Printer,
  CheckCircle2,
  Loader2,
  ExternalLink,
  Sparkles,
  Check,
  Award,
} from "lucide-react";

interface ReportsViewProps {
  reports: SessionReport[];
  mentorName: string;
  initialReportId?: string;
  onOpenBookingInConsole: (bookingId: string) => void;
  onSaveOrSubmitReport?: (
    bookingId: string,
    payload: ReportSavePayload,
    submitFinal: boolean
  ) => Promise<void> | void;
  onNavigate: (tab: string) => void;
}

const SERVICE_REPORT_SECTIONS: Record<
  string,
  Array<{ key: string; label: string; placeholder: string }>
> = {
  S01: [
    {
      key: "bulletAudit",
      label: "Line-by-Line Bullet & Structure Audit",
      placeholder:
        "Identify passive bullets, density issues, and top section hierarchy fixes...",
    },
    {
      key: "xyzRewrites",
      label: "Quantified XYZ Metric Rewrite Samples",
      placeholder:
        "Provide 2–3 concrete before -> after bullet rewrites with measurable scope...",
    },
  ],
  S02: [
    {
      key: "parserIssues",
      label: "ATS Parser & Formatting Findings",
      placeholder:
        "Tables, columns, header/footer traps, or section heading mismatches...",
    },
    {
      key: "keywordGap",
      label: "Target JD Keyword Gap Matrix",
      placeholder:
        "High-signal technical/role keywords missing vs target Tier-1 JDs...",
    },
  ],
  S03: [
    {
      key: "headlineAboutDraft",
      label: "Recommended Headline & About Section Copy",
      placeholder:
        "Draft clear search-indexed headline and outcome-focused About narrative...",
    },
    {
      key: "featuredVisibility",
      label: "Featured Proof & Recruiter Search Optimization",
      placeholder:
        "Pin recommendations, experience descriptions, and recruiter keyword placement...",
    },
  ],
  S05: [
    {
      key: "starEvaluation",
      label: "STAR Story Clarity & Ownership Signals",
      placeholder:
        "Assess specificity of S/T/A/R framing, 'I vs We' ownership, and follow-up depth...",
    },
    {
      key: "leadershipGaps",
      label: "Conflict, Ambiguity & Executive Presence Notes",
      placeholder:
        "Highlight strongest stories and stories needing tighter metrics or reflection...",
    },
  ],
  S06: [
    {
      key: "decompositionTradeoffs",
      label: "Problem Decomposition & Tradeoff Reasoning",
      placeholder:
        "Evaluate clarifying questions, brute-force-to-optimal path, or HLD tradeoffs...",
    },
    {
      key: "complexityEdgeCases",
      label: "Time/Space Complexity & Production Edge Cases",
      placeholder:
        "Note bug catches, dry-run discipline, concurrency/scale failure modes...",
    },
  ],
  S09: [
    {
      key: "baselineGaps",
      label: "Current Readiness Baseline & Highest-Leverage Gaps",
      placeholder:
        "Diagnose skill/project/signal bottlenecks relative to target timeline...",
    },
    {
      key: "milestonePlan",
      label: "Sequenced 30 / 60 / 90-Day Milestone Roadmap",
      placeholder:
        "Week-by-week deliverables, proof-of-work projects, and mock interview cadence...",
    },
  ],
};

export function ReportsView({
  reports,
  mentorName,
  initialReportId,
  onOpenBookingInConsole,
  onSaveOrSubmitReport,
  onNavigate,
}: ReportsViewProps) {
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [selectedId, setSelectedId] = React.useState<string | undefined>(
    initialReportId
  );

  React.useEffect(() => {
    if (initialReportId) {
      setSelectedId(initialReportId);
    } else if (!selectedId && reports.length > 0) {
      setSelectedId(reports[0].id);
    }
  }, [initialReportId, reports, selectedId]);

  const filteredReports = React.useMemo(() => {
    if (statusFilter === "all") return reports;
    return reports.filter((r) =>
      r.status.toLowerCase().includes(statusFilter.toLowerCase())
    );
  }, [reports, statusFilter]);

  const activeReport = React.useMemo(
    () =>
      reports.find((r) => r.id === selectedId) ||
      filteredReports[0] ||
      reports[0] ||
      null,
    [reports, filteredReports, selectedId]
  );

  const [summary, setSummary] = React.useState("");
  const [strengthsText, setStrengthsText] = React.useState("");
  const [growthText, setGrowthText] = React.useState("");
  const [rubricScores, setRubricScores] = React.useState<Record<string, number>>({});
  const [structuredSections, setStructuredSections] = React.useState<
    Record<string, string>
  >({});
  const [actionItems, setActionItems] = React.useState<ActionPlanItem[]>([]);
  const [verdict, setVerdict] = React.useState<"strong_hire" | "lean_hire" | "not_ready" | "">("");
  const [verdictRationale, setVerdictRationale] = React.useState("");
  const [weaknesses, setWeaknesses] = React.useState<
    Array<{ weakness: string; evidence_example: string; practical_step: string }>
  >([]);
  const [copilotLoading, setCopilotLoading] = React.useState(false);
  const [copilotAudit, setCopilotAudit] = React.useState<{
    clarityScore: number;
    strengthsFound: string[];
    collaborativeNudges: Array<{ id: string; criterion: string; suggestion: string; fieldHint?: string }>;
  } | null>(null);
  const [keptOverrides, setKeptOverrides] = React.useState<Array<{ nudgeId: string; keptAt: string }>>([]);
  const [busyMode, setBusyMode] = React.useState<"draft" | "submit" | null>(null);

  React.useEffect(() => {
    if (!activeReport) return;
    setSummary(activeReport.summary || "");
    setStrengthsText((activeReport.strengths || []).join("\n"));
    setGrowthText((activeReport.improvementAreas || []).join("\n"));
    setVerdict(activeReport.verdict || "");
    setVerdictRationale(activeReport.verdictRationale || "");
    setWeaknesses(
      activeReport.weaknessesJson && activeReport.weaknessesJson.length > 0
        ? activeReport.weaknessesJson.slice(0, 3)
        : [
            {
              weakness: activeReport.improvementAreas?.[0] || "",
              evidence_example: "",
              practical_step: "",
            },
          ]
    );
    setCopilotAudit(null);
    setKeptOverrides([]);

    const svc = getServiceById(activeReport.serviceId);
    const initialScores: Record<string, number> = {};
    for (const crit of svc.rubricCriteria) {
      const match = activeReport.rubricScores?.find(
        (rs) => rs.criterionId === crit.id || rs.label === crit.label
      );
      initialScores[crit.label] = match ? Number(match.rating) : 4;
    }
    setRubricScores(initialScores);

    setActionItems(
      activeReport.actionPlan && activeReport.actionPlan.length > 0
        ? activeReport.actionPlan
        : [
            {
              id: `act-${Date.now()}`,
              action: "",
              priority: "High",
              timeframe: "Within 7 days",
            },
          ]
    );
    setStructuredSections({});
  }, [activeReport]);

  const handleSave = async (submitFinal: boolean) => {
    if (!activeReport || !onSaveOrSubmitReport) return;
    setBusyMode(submitFinal ? "submit" : "draft");
    try {
      const cleanWeaknesses = weaknesses
        .map((w) => ({
          weakness: w.weakness.trim(),
          evidence_example: w.evidence_example.trim(),
          practical_step: w.practical_step.trim(),
        }))
        .filter((w) => w.weakness.length > 0)
        .slice(0, 3);

      const strengths = strengthsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const growthAreas =
        cleanWeaknesses.length > 0
          ? cleanWeaknesses.map((w) => w.weakness)
          : growthText
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean);
      const cleanActions = actionItems.filter((a) => a.action.trim().length > 0);

      await onSaveOrSubmitReport(
        activeReport.bookingId,
        {
          summary: summary.trim(),
          strengths,
          growthAreas,
          actionItems: cleanActions,
          rubricScores,
          templateKey: activeReport.serviceId,
          structuredSections,
          verdict: verdict || null,
          verdictRationale: verdictRationale.trim() || null,
          strengthsJson: strengths,
          weaknessesJson: cleanWeaknesses,
          aiCheckUsed: Boolean(copilotAudit),
          aiQualityAudit: copilotAudit,
          aiOverridesJson: keptOverrides,
        },
        submitFinal
      );
    } finally {
      setBusyMode(null);
    }
  };

  if (reports.length === 0) {
    return (
      <div className="rounded-xl bg-white border border-[#e7e7eb] p-10 text-center space-y-3">
        <FileCheck2 className="h-8 w-8 text-zinc-400 mx-auto" />
        <h3 className="text-sm font-bold text-[#171717]">
          No Session Reports Yet
        </h3>
        <p className="text-xs text-[#66666f] max-w-md mx-auto">
          Once sessions are booked, structured deliverable workbenches with 48-hour SLA tracking appear here.
        </p>
        <button
          type="button"
          onClick={() => onNavigate("bookings")}
          className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] px-4 py-2 text-xs font-semibold text-[#171717] hover:bg-zinc-100"
        >
          View Bookings Queue
        </button>
      </div>
    );
  }

  const activeService = activeReport
    ? getServiceById(activeReport.serviceId)
    : null;
  const templateFields = activeReport
    ? SERVICE_REPORT_SECTIONS[activeReport.serviceId] ||
      SERVICE_REPORT_SECTIONS.S09
    : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Queue */}
      <div className="lg:col-span-4 rounded-xl bg-white border border-[#e7e7eb] p-4 space-y-3 h-fit">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#66666f]">
            Deliverables Queue ({reports.length})
          </h3>
          <span className="text-[11px] font-medium text-[#171717]">
            {mentorName}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "All" },
            { id: "pending", label: "Pending" },
            { id: "delivered", label: "Delivered" },
            { id: "revision", label: "Revision" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold border ${
                statusFilter === f.id
                  ? "bg-[#5145cd] text-white border-[#5145cd]"
                  : "bg-[#fafafc] text-[#66666f] border-[#e7e7eb]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
          {filteredReports.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedId(r.id)}
              className={`w-full text-left rounded-lg border p-3 transition-colors ${
                r.id === activeReport?.id
                  ? "border-[#5145cd] bg-indigo-50/50"
                  : "border-[#e7e7eb] bg-[#fafafc] hover:border-zinc-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-[#5145cd]">
                  {r.bookingRef}
                </span>
                <StatusBadge label={r.status} tone={getToneForStatus(r.status)} />
              </div>
              <div className="mt-1 text-xs font-bold text-[#171717]">
                {r.studentName}
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#66666f]">
                <span>{r.serviceId}</span>
                <span>{r.slaRemainingLabel}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right Structured Editor */}
      {activeReport && activeService && (
        <div className="lg:col-span-8 rounded-xl bg-white border border-[#e7e7eb] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#e7e7eb]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[#fafafc] border border-[#e7e7eb] px-2 py-0.5 font-mono text-xs font-bold text-[#171717]">
                  {activeReport.bookingRef}
                </span>
                <StatusBadge
                  label={activeReport.status}
                  tone={getToneForStatus(activeReport.status)}
                />
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5">
                  <Clock className="h-3 w-3" />
                  {activeReport.slaRemainingLabel}
                </span>
              </div>
              <h2 className="mt-2 text-base sm:text-lg font-bold text-[#171717]">
                {activeService.deliverableName} — {activeReport.studentName}
              </h2>
              <p className="text-xs text-[#66666f]">
                Service {activeReport.serviceId} • {activeService.name} • Session{" "}
                {activeReport.sessionDate}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenBookingInConsole(activeReport.bookingId)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#e7e7eb] bg-[#fafafc] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-zinc-100"
              >
                <span>Session Console</span>
                <ExternalLink className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#e7e7eb] bg-[#fafafc] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-zinc-100"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {activeReport.revisionRequestReason && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <span className="font-bold">Revision Requested:</span>{" "}
              {activeReport.revisionRequestReason}
            </div>
          )}

          {/* Rubric Scores (1-5) */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#66666f]">
              1. Service Rubric Evaluation (1–5 Scale)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeService.rubricCriteria.map((crit) => (
                <div
                  key={crit.id}
                  className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#171717]">
                      {crit.label}
                    </div>
                    <div className="text-[11px] text-[#66666f]">
                      {crit.guidance}
                    </div>
                  </div>
                  <select
                    value={rubricScores[crit.label] ?? 4}
                    onChange={(e) =>
                      setRubricScores((prev) => ({
                        ...prev,
                        [crit.label]: Number(e.target.value),
                      }))
                    }
                    className="rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-1.5 text-xs font-bold text-[#171717]"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Service-Specific Template Sections */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#66666f]">
              2. {activeService.name} Deliverable Template
            </h3>
            {templateFields.map((tf) => (
              <div key={tf.key}>
                <label className="block text-xs font-semibold text-[#171717] mb-1">
                  {tf.label}
                </label>
                <textarea
                  rows={3}
                  value={structuredSections[tf.key] || ""}
                  onChange={(e) =>
                    setStructuredSections((prev) => ({
                      ...prev,
                      [tf.key]: e.target.value,
                    }))
                  }
                  placeholder={tf.placeholder}
                  className="w-full rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-2.5 text-xs text-[#171717] focus:border-[#5145cd] focus:bg-white focus:outline-none"
                />
              </div>
            ))}
          </div>

          {/* Executive Summary & Hire / Readiness Verdict */}
          <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/35 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#5145cd] flex items-center gap-1.5">
                <Award className="h-4 w-4" />
                <span>3A. Hire / Readiness Verdict (Blind-Released)</span>
              </h3>
              <span className="text-[11px] text-[#66666f]">
                Negative verdicts never penalize your mentor rating or fairness index
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: "strong_hire", label: "Strong Hire / Ready Now", tone: "border-emerald-400 bg-emerald-50 text-emerald-900" },
                { id: "lean_hire", label: "Lean Hire / Close", tone: "border-amber-400 bg-amber-50 text-amber-900" },
                { id: "not_ready", label: "Not Ready Yet", tone: "border-rose-300 bg-rose-50 text-rose-900" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVerdict(opt.id as "strong_hire" | "lean_hire" | "not_ready")}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer transition-all ${
                    verdict === opt.id
                      ? `${opt.tone} ring-2 ring-[#5145cd]/30`
                      : "border-[#e7e7eb] bg-white text-[#66666f] hover:border-zinc-300"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={verdictRationale}
              onChange={(e) => setVerdictRationale(e.target.value)}
              placeholder="Explain why the session evidence supports this verdict..."
              className="w-full rounded-lg border border-[#e7e7eb] bg-white p-2.5 text-xs text-[#171717]"
            />
          </div>

          {/* Executive Summary */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#66666f] mb-1">
              3B. Executive Summary *
            </label>
            <textarea
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Clear synthesis of session findings, readiness stance, and highest-priority takeaways..."
              className="w-full rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3 text-xs text-[#171717] focus:border-[#5145cd] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Top-3 Evidence-Backed Weaknesses */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-[#66666f]">
                3C. Top-3 Evidence-Backed Weaknesses (Max 3)
              </label>
              {weaknesses.length < 3 && (
                <button
                  type="button"
                  onClick={() =>
                    setWeaknesses((prev) => [
                      ...prev,
                      { weakness: "", evidence_example: "", practical_step: "" },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#5145cd] hover:underline cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Evidence Point</span>
                </button>
              )}
            </div>
            <div className="space-y-2.5">
              {weaknesses.map((w, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#e7e7eb] bg-[#fafafc] p-3 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#171717]">Weakness #{idx + 1}</span>
                    {weaknesses.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setWeaknesses((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-zinc-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={w.weakness}
                    onChange={(e) =>
                      setWeaknesses((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, weakness: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Core gap (e.g., Missing scale/latency metrics on backend project)"
                    className="w-full rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={w.evidence_example}
                    onChange={(e) =>
                      setWeaknesses((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, evidence_example: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Session evidence example (e.g., Bullet 2 said 'Built API' with zero RPS or p99 stats)"
                    className="w-full rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={w.practical_step}
                    onChange={(e) =>
                      setWeaknesses((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, practical_step: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Practical fix before 7-day verification (e.g., Add load-test throughput & latency delta)"
                    className="w-full rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Strengths & Growth Areas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1">
                Key Strengths (one per line)
              </label>
              <textarea
                rows={3}
                value={strengthsText}
                onChange={(e) => setStrengthsText(e.target.value)}
                placeholder="Strong distributed systems intuition&#10;Concise ownership examples"
                className="w-full rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-2.5 text-xs text-[#171717]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1">
                Priority Growth Areas (one per line)
              </label>
              <textarea
                rows={3}
                value={growthText}
                onChange={(e) => setGrowthText(e.target.value)}
                placeholder="Quantify latency/scale deltas&#10;Strengthen failure-mode handling"
                className="w-full rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-2.5 text-xs text-[#171717]"
              />
            </div>
          </div>

          {/* Action Plan Builder */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-[#66666f]">
                4. Next-Step Action Plan
              </label>
              <button
                type="button"
                onClick={() =>
                  setActionItems((prev) => [
                    ...prev,
                    {
                      id: `act-${Date.now()}-${prev.length}`,
                      action: "",
                      priority: "Medium",
                      timeframe: "Within 14 days",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#5145cd] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Action Item</span>
              </button>
            </div>

            <div className="space-y-2">
              {actionItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={item.action}
                    placeholder="Specific candidate action step..."
                    onChange={(e) =>
                      setActionItems((prev) =>
                        prev.map((a, i) =>
                          i === idx ? { ...a, action: e.target.value } : a
                        )
                      )
                    }
                    className="sm:col-span-6 rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <select
                    value={item.priority}
                    onChange={(e) =>
                      setActionItems((prev) =>
                        prev.map((a, i) =>
                          i === idx
                            ? {
                                ...a,
                                priority: e.target.value as "High" | "Medium" | "Low",
                              }
                            : a
                        )
                      )
                    }
                    className="sm:col-span-2 rounded-lg border border-[#e7e7eb] bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                  <input
                    type="text"
                    value={item.timeframe}
                    onChange={(e) =>
                      setActionItems((prev) =>
                        prev.map((a, i) =>
                          i === idx ? { ...a, timeframe: e.target.value } : a
                        )
                      )
                    }
                    className="sm:col-span-3 rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setActionItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="sm:col-span-1 text-zinc-400 hover:text-rose-600 flex justify-center"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Optional Ego-Safe AI Report Quality Co-Pilot */}
          {copilotAudit && (
            <div className="rounded-xl border border-violet-200 bg-violet-50/55 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-violet-950 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
                  Optional AI Quality Co-Pilot Suggestions (Clarity: {copilotAudit.clarityScore}/100)
                </span>
                <span className="text-[11px] text-violet-700">Never blocks submission</span>
              </div>
              {copilotAudit.collaborativeNudges.length === 0 ? (
                <p className="text-emerald-800 font-semibold">
                  All 9 clarity criteria look crisp and well-evidenced!
                </p>
              ) : (
                <div className="space-y-2">
                  {copilotAudit.collaborativeNudges.map((nudge) => {
                    const isKept = keptOverrides.some((k) => k.nudgeId === nudge.id);
                    return (
                      <div
                        key={nudge.id}
                        className="rounded-lg border border-violet-200 bg-white px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <p className="text-zinc-800">{nudge.suggestion}</p>
                        <button
                          type="button"
                          disabled={isKept}
                          onClick={() =>
                            setKeptOverrides((prev) => [
                              ...prev,
                              { nudgeId: nudge.id, keptAt: new Date().toISOString() },
                            ])
                          }
                          className={`shrink-0 inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                            isKept
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                              : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          {isKept ? "Kept Your Wording" : "Keep My Wording"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Footer Submit Actions */}
          <div className="pt-4 border-t border-[#e7e7eb] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-xs text-[#66666f]">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                Finalizing within 48h releases your 80% escrow share to Eligible for Payout.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={copilotLoading}
                onClick={async () => {
                  if (!activeReport) return;
                  setCopilotLoading(true);
                  try {
                    const res = await fetch("/api/ai/report-quality-check", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        bookingId: activeReport.bookingId,
                        serviceCode: activeReport.serviceId,
                        targetRole: activeReport.targetRole,
                        verdict,
                        verdictRationale,
                        rubricScores,
                        summaryNotes: summary,
                        strengths: strengthsText.split("\n").filter(Boolean),
                        weaknesses,
                        actionItems,
                      }),
                    });
                    const json = await res.json();
                    if (res.ok && json.audit) {
                      setCopilotAudit(json.audit);
                    }
                  } finally {
                    setCopilotLoading(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-100 disabled:opacity-50 cursor-pointer"
              >
                {copilotLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
                )}
                <span>Run AI Quality Co-Pilot</span>
              </button>

              <button
                type="button"
                disabled={busyMode !== null || !onSaveOrSubmitReport}
                onClick={() => handleSave(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e7e7eb] bg-[#fafafc] px-4 py-2 text-xs font-semibold text-[#171717] hover:bg-zinc-100 disabled:opacity-50"
              >
                {busyMode === "draft" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>Save Draft</span>
              </button>

              <button
                type="button"
                disabled={
                  busyMode !== null ||
                  !onSaveOrSubmitReport ||
                  summary.trim().length < 15
                }
                onClick={() => handleSave(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#5145cd] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4035b3] disabled:opacity-50"
              >
                {busyMode === "submit" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Submit Final Report</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
