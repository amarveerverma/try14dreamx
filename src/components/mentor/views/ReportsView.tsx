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
  Lock,
} from "lucide-react";

interface ReportsViewProps {
  reports: SessionReport[];
  mentorName: string;
  initialReportId?: string;
  rightRailSlot?: React.ReactNode;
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
  rightRailSlot,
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
  const [verdict, setVerdict] = React.useState<
    "strong_hire" | "lean_hire" | "not_ready" | ""
  >("");
  const [verdictRationale, setVerdictRationale] = React.useState("");
  const [weaknesses, setWeaknesses] = React.useState<
    Array<{ weakness: string; evidence_example: string; practical_step: string }>
  >([]);
  const [copilotLoading, setCopilotLoading] = React.useState(false);
  const [copilotAudit, setCopilotAudit] = React.useState<{
    clarityScore: number;
    strengthsFound: string[];
    collaborativeNudges: Array<{
      id: string;
      criterion: string;
      suggestion: string;
      fieldHint?: string;
    }>;
  } | null>(null);
  const [keptOverrides, setKeptOverrides] = React.useState<
    Array<{ nudgeId: string; keptAt: string }>
  >([]);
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

  const handleRunCopilot = async () => {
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
  };

  if (reports.length === 0) {
    return (
      <div className="space-y-5">
        {rightRailSlot}
        <div className="rounded-2xl bg-white border border-[#E7E7EB] p-10 text-center space-y-3">
          <FileCheck2 className="h-8 w-8 text-[#73737C] mx-auto" />
          <h3 className="text-sm font-bold text-[#18181B]">No Session Reports Yet</h3>
          <p className="text-xs text-[#73737C] max-w-md mx-auto">
            Once sessions are booked, structured deliverable workbenches with 48-hour SLA tracking appear here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("bookings")}
            className="tactile rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#EEF2FF] cursor-pointer"
          >
            View Bookings Queue
          </button>
        </div>
      </div>
    );
  }

  const activeService = activeReport
    ? getServiceById(activeReport.serviceId)
    : null;
  const templateFields = activeReport
    ? SERVICE_REPORT_SECTIONS[activeReport.serviceId] || SERVICE_REPORT_SECTIONS.S09
    : [];

  return (
    <div className="space-y-5">
      {/* 1. Compact Header + Filter Pills (Stitch 08_reports) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
            Reports (48h)
          </h1>
          <p className="text-xs text-[#73737C]">
            Structured outcome-accountable feedback studio &amp; 7-day fix verification ({mentorName}).
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E7EB] bg-white px-3 py-1 text-[11px] font-medium text-[#52525B] self-start sm:self-center">
          <Lock className="h-3 w-3 text-[#5145CD]" />
          <span>Blind-Release Protection Active</span>
        </span>
      </div>

      {/* Horizontal Filter & Quick Report Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: `All Reports (${reports.length})` },
            { id: "pending", label: "Pending / Due" },
            { id: "submitted", label: "Delivered" },
            { id: "revision", label: "Revision Requested" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`tactile rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer transition-colors ${
                statusFilter === f.id
                  ? "bg-rose-50 text-[#BA1A1A] border-rose-200"
                  : "bg-white text-[#73737C] border-[#E7E7EB] hover:text-[#18181B]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filteredReports.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            {filteredReports.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                  r.id === activeReport?.id
                    ? "bg-[#EEF2FF] border-[#5145CD] text-[#3828B5]"
                    : "bg-white border-[#E7E7EB] text-[#73737C] hover:text-[#18181B]"
                }`}
              >
                <span className="font-mono font-bold mr-1">{r.bookingRef}</span>
                <span>{r.studentName.split(" ")[0]}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2. 12-Col Workbench Split: Editor (8) + Co-Pilot & Fix/Async Queues (4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {activeReport && activeService && (
          <div className="lg:col-span-8 rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-5">
            {/* Report Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E7E7EB]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#18181B]">
                    {activeReport.bookingRef} • {activeService.name} ({activeReport.serviceId})
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6B38D4] bg-[#F5F3FF] border border-[#DDD6FE] rounded-full px-2.5 py-0.5">
                    <Clock className="h-3 w-3" />
                    {activeReport.slaRemainingLabel}
                  </span>
                </div>
                <p className="text-xs text-[#73737C]">
                  Candidate: <strong className="text-[#18181B]">{activeReport.studentName}</strong> • Session {activeReport.sessionDate} •{" "}
                  <StatusBadge
                    label={activeReport.status}
                    tone={getToneForStatus(activeReport.status)}
                    size="sm"
                  />
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenBookingInConsole(activeReport.bookingId)}
                  className="tactile inline-flex items-center gap-1 rounded-xl border border-[#E7E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#18181B] hover:bg-[#F7F7F8] cursor-pointer"
                >
                  <span>Open Booking</span>
                  <ExternalLink className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="tactile inline-flex items-center gap-1 rounded-xl border border-[#E7E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#18181B] hover:bg-[#F7F7F8] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print PDF</span>
                </button>
              </div>
            </div>

            {activeReport.revisionRequestReason && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <span className="font-bold">Revision Requested:</span>{" "}
                {activeReport.revisionRequestReason}
              </div>
            )}

            {/* 3A. Hire / Readiness Verdict */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#18181B] flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-[#5145CD]" />
                  <span>3A. Hire / Readiness Verdict (Blind-Released)</span>
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#16834A]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Negative verdicts never penalize mentor rating or fairness
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: "strong_hire",
                    title: "Strong Hire / Ready Now",
                    sub: "Clear bar-raiser signals across system design & rubric.",
                  },
                  {
                    id: "lean_hire",
                    title: "Lean Hire / Close",
                    sub: "Solid fundamentals; needs sharper rigor in target areas.",
                  },
                  {
                    id: "not_ready",
                    title: "Not Ready Yet",
                    sub: "Foundational gaps require structured 7-day remediation.",
                  },
                ].map((opt) => {
                  const selected = verdict === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setVerdict(opt.id as "strong_hire" | "lean_hire" | "not_ready")
                      }
                      className={`tactile text-left rounded-xl border p-3.5 transition-all cursor-pointer space-y-1 ${
                        selected
                          ? "border-2 border-[#5145CD] bg-[#EEF2FF]/35"
                          : "border-[#E7E7EB] bg-white hover:border-[#C7D2FE]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#18181B]">{opt.title}</span>
                        <span
                          className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                            selected ? "border-[#5145CD] bg-[#5145CD]" : "border-[#E7E7EB]"
                          }`}
                        >
                          {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#73737C] leading-snug">{opt.sub}</p>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#73737C] mb-1">
                  Verdict Rationale
                </label>
                <textarea
                  rows={2}
                  value={verdictRationale}
                  onChange={(e) => setVerdictRationale(e.target.value)}
                  placeholder="Explain why the session evidence supports this verdict..."
                  className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-2.5 text-xs text-[#18181B] focus:bg-white focus:border-[#5145CD] focus:outline-none"
                />
              </div>
            </div>

            {/* 1. Rubric Evaluation */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#73737C]">
                Service Rubric Evaluation (1–5 Scale)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeService.rubricCriteria.map((crit) => (
                  <div
                    key={crit.id}
                    className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#18181B]">{crit.label}</div>
                      <div className="text-[11px] text-[#73737C]">{crit.guidance}</div>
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

            {/* 2. Deliverable Template */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#73737C]">
                {activeService.name} Deliverable Template
              </h3>
              {templateFields.map((tf) => (
                <div key={tf.key}>
                  <label className="block text-xs font-semibold text-[#18181B] mb-1">
                    {tf.label}
                  </label>
                  <textarea
                    rows={2}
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

            {/* 3B & 3C. Executive Summary & Top-3 Evidence-Backed Weaknesses */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#18181B]">
                  3B &amp; 3C. Executive Summary &amp; Top-3 Evidence-Backed Weaknesses
                </h3>
                <span className="text-[11px] font-mono text-[#73737C]">
                  {weaknesses.length} / 3 Added
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#73737C] mb-1">
                  Executive Summary *
                </label>
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Clear synthesis of session findings, readiness stance, and highest-priority takeaways..."
                  className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3 text-xs text-[#18181B] focus:border-[#5145CD] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-3">
                {weaknesses.map((w, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#5145CD]">
                        Weakness #{idx + 1}
                      </span>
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

                    <div>
                      <label className="block text-[11px] font-medium text-[#73737C] mb-1">
                        Weakness
                      </label>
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
                        className="w-full rounded-xl border border-[#E7E7EB] bg-white px-3 py-2 text-xs text-[#18181B]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#73737C] mb-1">
                        Session Evidence Example
                      </label>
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
                        placeholder="Exact observed example (e.g., Bullet 2 said 'Built API' with zero RPS or p99 stats)"
                        className="w-full rounded-xl border border-[#E7E7EB] bg-white px-3 py-2 text-xs text-[#18181B]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#73737C] mb-1">
                        Practical Next Step
                      </label>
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
                        placeholder="Concrete fix before 7-day verification (e.g., Add load-test throughput & p99 delta)"
                        className="w-full rounded-xl border border-[#E7E7EB] bg-white px-3 py-2 text-xs text-[#18181B]"
                      />
                    </div>
                  </div>
                ))}

                {weaknesses.length < 3 && (
                  <button
                    type="button"
                    onClick={() =>
                      setWeaknesses((prev) => [
                        ...prev,
                        { weakness: "", evidence_example: "", practical_step: "" },
                      ])
                    }
                    className="w-full rounded-xl border border-dashed border-[#C7D2FE] bg-white py-2.5 text-xs font-semibold text-[#5145CD] hover:bg-[#EEF2FF]/45 inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Evidence Point (Max 3)</span>
                  </button>
                )}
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

            {/* 4. Action Plan Builder */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-[#73737C]">
                  Next-Step Action Plan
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

            {/* Footer Submit Actions */}
            <div className="pt-4 border-t border-[#E7E7EB] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyMode !== null || !onSaveOrSubmitReport}
                  onClick={() => handleSave(false)}
                  className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#E7E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#F7F7F8] disabled:opacity-50 cursor-pointer"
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
                  disabled={copilotLoading}
                  onClick={() => void handleRunCopilot()}
                  className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 py-2 text-xs font-semibold text-[#6B38D4] hover:bg-[#EDE9FE] disabled:opacity-50 cursor-pointer"
                >
                  {copilotLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#6B38D4]" />
                  )}
                  <span>Run AI Quality Co-Pilot ✨</span>
                </button>
              </div>

              <button
                type="button"
                disabled={
                  busyMode !== null ||
                  !onSaveOrSubmitReport ||
                  summary.trim().length < 15
                }
                onClick={() => handleSave(true)}
                className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3828B5] disabled:opacity-50 cursor-pointer"
              >
                {busyMode === "submit" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Sign &amp; Deliver Report (Unlocks Escrow Hold)</span>
              </button>
            </div>
          </div>
        )}

        {/* Right 4 Cols: Sticky AI Report Quality Co-Pilot + Fix Verification / Async Queues */}
        <div className="lg:col-span-4 space-y-5">
          {/* AI Report Quality Co-Pilot Card */}
          <div className="rounded-2xl border border-[#E7E7EB] bg-white p-5 space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#18181B]">
                  AI Report Quality Co-Pilot
                </h3>
                <p className="text-[11px] text-[#73737C]">
                  Optional · Never Blocks Submission
                </p>
              </div>
              {copilotAudit && (
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-[#16834A]">
                  Clarity {copilotAudit.clarityScore}/100
                </span>
              )}
            </div>

            {!copilotAudit ? (
              <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/60 p-3.5 space-y-2">
                <p className="text-[11px] text-[#18181B] leading-relaxed">
                  Click{" "}
                  <strong className="text-[#6B38D4]">Run AI Quality Co-Pilot</strong>{" "}
                  to inspect evidence specificity across all 9 report quality criteria before submitting.
                </p>
                <button
                  type="button"
                  disabled={copilotLoading || !activeReport}
                  onClick={() => void handleRunCopilot()}
                  className="tactile w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#6B38D4] px-3 py-2 text-xs font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-50 cursor-pointer"
                >
                  {copilotLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>Run Optional Check</span>
                </button>
              </div>
            ) : copilotAudit.collaborativeNudges.length === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[#16834A] font-semibold">
                All 9 clarity criteria look crisp and well-evidenced!
              </div>
            ) : (
              <div className="space-y-2.5">
                {copilotAudit.collaborativeNudges.map((nudge) => {
                  const isKept = keptOverrides.some((k) => k.nudgeId === nudge.id);
                  return (
                    <div
                      key={nudge.id}
                      className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/50 p-3 space-y-2"
                    >
                      <p className="text-[11px] text-[#18181B] leading-relaxed">
                        <strong className="text-[#6B38D4]">Tip:</strong> {nudge.suggestion}
                      </p>
                      <button
                        type="button"
                        disabled={isKept}
                        onClick={() =>
                          setKeptOverrides((prev) => [
                            ...prev,
                            { nudgeId: nudge.id, keptAt: new Date().toISOString() },
                          ])
                        }
                        className={`tactile inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                          isKept
                            ? "border-emerald-300 bg-emerald-50 text-[#16834A]"
                            : "border-[#E7E7EB] bg-white text-[#18181B] hover:bg-[#F7F7F8]"
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        {isKept ? "Kept Your Wording" : "Keep My Wording"}
                      </button>
                    </div>
                  );
                })}
                <p className="text-[10px] text-[#73737C]">
                  Overrides log cleanly with zero impact on mentor score.
                </p>
              </div>
            )}
          </div>

          {rightRailSlot}
        </div>
      </div>
    </div>
  );
}
