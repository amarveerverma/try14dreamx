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
import { MotionCard } from "@/components/ui/motion";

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
      <MotionCard className="rounded-2xl bg-white border border-[#E7E7EB] p-10 text-center space-y-3">
        <FileCheck2 className="h-8 w-8 text-[#73737C] mx-auto" />
        <h3 className="text-sm font-bold text-[#18181B]">
          No Session Reports Yet
        </h3>
        <p className="text-xs text-[#73737C] max-w-md mx-auto">
          Once sessions are booked, structured deliverable workbenches with 48-hour SLA tracking appear here.
        </p>
        <button
          type="button"
          onClick={() => onNavigate("bookings")}
          className="tactile rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#EEF2FF] hover:border-[#C7D2FE] hover:text-[#3828B5] cursor-pointer"
        >
          View Bookings Queue
        </button>
      </MotionCard>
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
      <MotionCard className="lg:col-span-4 rounded-2xl bg-white border border-[#E7E7EB] p-4 space-y-3 h-fit">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#73737C]">
            Deliverables Queue ({reports.length})
          </h3>
          <span className="text-[11px] font-medium text-[#18181B]">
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
              className={`tactile rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                statusFilter === f.id
                  ? "bg-[#5145CD] text-white border-[#5145CD]"
                  : "bg-[#F7F7F8] text-[#73737C] border-[#E7E7EB] hover:text-[#18181B]"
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
              className={`tactile w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                r.id === activeReport?.id
                  ? "border-[#5145CD] bg-[#EEF2FF]/60 ring-1 ring-[#5145CD]/20"
                  : "border-[#E7E7EB] bg-[#F7F7F8] hover:border-[#C7D2FE]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-[#3828B5]">
                  {r.bookingRef}
                </span>
                <StatusBadge label={r.status} tone={getToneForStatus(r.status)} />
              </div>
              <div className="mt-1 text-xs font-bold text-[#18181B]">
                {r.studentName}
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[11px] font-mono text-[#73737C]">
                <span>{r.serviceId}</span>
                <span>{r.slaRemainingLabel}</span>
              </div>
            </button>
          ))}
        </div>
      </MotionCard>

      {/* Right Structured Editor */}
      {activeReport && activeService && (
        <MotionCard className="lg:col-span-8 rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E7E7EB]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#F7F7F8] border border-[#E7E7EB] px-2 py-0.5 font-mono text-xs font-bold text-[#18181B]">
                  {activeReport.bookingRef}
                </span>
                <StatusBadge
                  label={activeReport.status}
                  tone={getToneForStatus(activeReport.status)}
                />
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#A7670B] bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5">
                  <Clock className="h-3 w-3" />
                  {activeReport.slaRemainingLabel}
                </span>
              </div>
              <h2 className="mt-2 text-base sm:text-lg font-bold text-[#18181B]">
                {activeService.deliverableName} — {activeReport.studentName}
              </h2>
              <p className="text-xs text-[#73737C]">
                Service {activeReport.serviceId} • {activeService.name} • Session{" "}
                {activeReport.sessionDate}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenBookingInConsole(activeReport.bookingId)}
                className="tactile inline-flex items-center gap-1 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-1.5 text-xs font-semibold text-[#18181B] hover:bg-white hover:border-[#C7D2FE] cursor-pointer"
              >
                <span>Session Console</span>
                <ExternalLink className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="tactile inline-flex items-center gap-1 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-1.5 text-xs font-semibold text-[#18181B] hover:bg-white hover:border-[#C7D2FE] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {activeReport.revisionRequestReason && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <span className="font-bold">Revision Requested:</span>{" "}
              {activeReport.revisionRequestReason}
            </div>
          )}

          {/* Rubric Scores (1-5) */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#73737C]">
              1. Service Rubric Evaluation (1–5 Scale)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeService.rubricCriteria.map((crit) => (
                <div
                  key={crit.id}
                  className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#18181B]">
                      {crit.label}
                    </div>
                    <div className="text-[11px] text-[#73737C]">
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
                    className="rounded-xl border border-[#E7E7EB] bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-[#18181B]"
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
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#73737C]">
              2. {activeService.name} Deliverable Template
            </h3>
            {templateFields.map((tf) => (
              <div key={tf.key}>
                <label className="block text-xs font-semibold text-[#18181B] mb-1">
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
                  className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-2.5 text-xs text-[#18181B] focus:border-[#5145CD] focus:bg-white focus:outline-none"
                />
              </div>
            ))}
          </div>

          {/* Executive Summary & Hire / Readiness Verdict */}
          <div className="space-y-3 rounded-2xl border border-[#C7D2FE] bg-[#EEF2FF]/45 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#3828B5] flex items-center gap-1.5">
                <Award className="h-4 w-4" />
                <span>3A. Hire / Readiness Verdict (Blind-Released)</span>
              </h3>
              <span className="text-[11px] text-[#73737C]">
                Negative verdicts never penalize your mentor rating or fairness index
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: "strong_hire", label: "Strong Hire / Ready Now", tone: "border-emerald-400 bg-emerald-50 text-[#16834A]" },
                { id: "lean_hire", label: "Lean Hire / Close", tone: "border-amber-400 bg-amber-50 text-[#A7670B]" },
                { id: "not_ready", label: "Not Ready Yet", tone: "border-rose-300 bg-rose-50 text-[#BA1A1A]" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVerdict(opt.id as "strong_hire" | "lean_hire" | "not_ready")}
                  className={`tactile rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition-all ${
                    verdict === opt.id
                      ? `${opt.tone} ring-2 ring-[#5145CD]/25`
                      : "border-[#E7E7EB] bg-white text-[#73737C] hover:border-[#C7D2FE]"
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
              className="w-full rounded-xl border border-[#E7E7EB] bg-white p-2.5 text-xs text-[#18181B]"
            />
          </div>

          {/* Executive Summary */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#73737C] mb-1">
              3B. Executive Summary *
            </label>
            <textarea
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Clear synthesis of session findings, readiness stance, and highest-priority takeaways..."
              className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3 text-xs text-[#18181B] focus:border-[#5145CD] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Top-3 Evidence-Backed Weaknesses */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-[#73737C]">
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
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#5145CD] hover:underline cursor-pointer"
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
                  className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#18181B]">Weakness #{idx + 1}</span>
                    {weaknesses.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setWeaknesses((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#73737C] hover:text-[#BA1A1A] cursor-pointer"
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
                    className="w-full rounded-xl border border-[#E7E7EB] bg-white px-2.5 py-1.5 text-xs"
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
                    className="w-full rounded-xl border border-[#E7E7EB] bg-white px-2.5 py-1.5 text-xs"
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
                    className="w-full rounded-xl border border-[#E7E7EB] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Strengths & Growth Areas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#18181B] mb-1">
                Key Strengths (one per line)
              </label>
              <textarea
                rows={3}
                value={strengthsText}
                onChange={(e) => setStrengthsText(e.target.value)}
                placeholder="Strong distributed systems intuition&#10;Concise ownership examples"
                className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-2.5 text-xs text-[#18181B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#18181B] mb-1">
                Priority Growth Areas (one per line)
              </label>
              <textarea
                rows={3}
                value={growthText}
                onChange={(e) => setGrowthText(e.target.value)}
                placeholder="Quantify latency/scale deltas&#10;Strengthen failure-mode handling"
                className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-2.5 text-xs text-[#18181B]"
              />
            </div>
          </div>

          {/* Action Plan Builder */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-[#73737C]">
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
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#5145CD] hover:underline cursor-pointer"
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
                    className="sm:col-span-6 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-2.5 py-1.5 text-xs"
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
                    className="sm:col-span-2 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-2 py-1.5 text-xs"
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
                    className="sm:col-span-3 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setActionItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="sm:col-span-1 text-[#73737C] hover:text-[#BA1A1A] flex justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Optional Ego-Safe AI Report Quality Co-Pilot */}
          {copilotAudit && (
            <div className="rounded-2xl border border-[#DDD6FE] bg-[#F5F3FF]/70 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#6B38D4] flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#6B38D4]" />
                  Optional AI Quality Co-Pilot Suggestions (Clarity: {copilotAudit.clarityScore}/100)
                </span>
                <span className="text-[11px] text-[#6B38D4]">Never blocks submission</span>
              </div>
              {copilotAudit.collaborativeNudges.length === 0 ? (
                <p className="text-[#16834A] font-semibold">
                  All 9 clarity criteria look crisp and well-evidenced!
                </p>
              ) : (
                <div className="space-y-2">
                  {copilotAudit.collaborativeNudges.map((nudge) => {
                    const isKept = keptOverrides.some((k) => k.nudgeId === nudge.id);
                    return (
                      <div
                        key={nudge.id}
                        className="rounded-xl border border-[#DDD6FE] bg-white px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <p className="text-[#18181B]">{nudge.suggestion}</p>
                        <button
                          type="button"
                          disabled={isKept}
                          onClick={() =>
                            setKeptOverrides((prev) => [
                              ...prev,
                              { nudgeId: nudge.id, keptAt: new Date().toISOString() },
                            ])
                          }
                          className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                            isKept
                              ? "border-emerald-300 bg-emerald-50 text-[#16834A]"
                              : "border-[#E7E7EB] bg-[#F7F7F8] text-[#18181B] hover:bg-white"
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
          <div className="pt-4 border-t border-[#E7E7EB] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-xs text-[#73737C]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#16834A]" />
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
                className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 py-2 text-xs font-semibold text-[#6B38D4] hover:bg-[#EDE9FE] disabled:opacity-50 cursor-pointer"
              >
                {copilotLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#6B38D4]" />
                )}
                <span>Run AI Quality Co-Pilot</span>
              </button>

              <button
                type="button"
                disabled={busyMode !== null || !onSaveOrSubmitReport}
                onClick={() => handleSave(false)}
                className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-white hover:border-[#C7D2FE] disabled:opacity-50 cursor-pointer"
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
                className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3828B5] disabled:opacity-50 cursor-pointer"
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
        </MotionCard>
      )}
    </div>
  );
}
