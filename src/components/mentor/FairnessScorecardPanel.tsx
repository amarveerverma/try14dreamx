"use client";

import * as React from "react";
import { ShieldCheck, Scale } from "lucide-react";
import type { MentorFairnessSnapshot } from "./types";

export function FairnessScorecardPanel({
  snapshot,
}: {
  snapshot: MentorFairnessSnapshot | null;
}) {
  if (!snapshot) return null;

  const { criteria, comparison, overall_fairness_score } = snapshot;
  const rows = [
    {
      label: "1. Report Completion",
      display: `${criteria.report_completion_rate}%`,
      pct: Math.min(100, criteria.report_completion_rate),
      tone: "indigo" as const,
      hint: "Submitted structured deliverables",
    },
    {
      label: "2. 48h Report SLA Compliance",
      display: `${criteria.sla_compliance_rate}%`,
      pct: Math.min(100, criteria.sla_compliance_rate),
      tone: "indigo" as const,
      hint:
        comparison.prev_sla_rate !== null
          ? `30d delta: ${comparison.sla_delta >= 0 ? "+" : ""}${comparison.sla_delta}%`
          : "On-time deliverable ratio",
    },
    {
      label: "3. Feedback Quality & Specificity",
      display: `${criteria.feedback_quality_score}%`,
      pct: Math.min(100, criteria.feedback_quality_score),
      tone: "indigo" as const,
      hint: "Actionable summary depth",
    },
    {
      label: "4. Blind Student Satisfaction",
      display: `${criteria.student_satisfaction_score}%`,
      pct: Math.min(100, criteria.student_satisfaction_score),
      tone: "emerald" as const,
      hint: "Decoupled from Not-Ready verdicts",
    },
    {
      label: "5. Session Evidence Score",
      display: `${criteria.evidence_score}%`,
      pct: Math.min(100, criteria.evidence_score),
      tone: "indigo" as const,
      hint: "Weaknesses backed by examples",
    },
    {
      label: "6. Valid Student Complaints",
      display: `${criteria.valid_complaints_count}`,
      pct: criteria.valid_complaints_count === 0 ? 100 : Math.max(10, 100 - criteria.valid_complaints_count * 25),
      tone: criteria.valid_complaints_count === 0 ? ("emerald" as const) : ("rose" as const),
      hint: "Upheld dispute resolutions",
    },
    {
      label: "7. Repeat Candidate Rate",
      display: `${criteria.repeat_rate}%`,
      pct: Math.min(100, Math.max(12, criteria.repeat_rate)),
      tone: "indigo" as const,
      hint: "Returning students",
    },
    {
      label: "8. Evaluation Consistency Index",
      display: `${criteria.evaluation_consistency_score}%`,
      pct: Math.min(100, criteria.evaluation_consistency_score),
      tone: "indigo" as const,
      hint: "Rubric calibration stability",
    },
  ];

  return (
    <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#5145CD]" />
            <h3 className="text-base font-bold text-[#18181B]">
              8-Criteria Mentor Fairness Scorecard (Composite: {overall_fairness_score} / 100)
            </h3>
          </div>
          <p className="mt-1 text-xs text-[#73737C]">
            Scores are strictly decoupled from Hire/No-Hire verdicts to guarantee unbiased candidate evaluation.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-1 font-mono text-xs font-bold text-[#3828B5] shrink-0">
          <ShieldCheck className="h-3.5 w-3.5 text-[#5145CD]" />
          <span>{overall_fairness_score} / 100</span>
        </span>
      </div>

      <div className="space-y-3.5">
        {rows.map((r) => (
          <div key={r.label} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#18181B]">{r.label}</span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  r.tone === "emerald"
                    ? "text-[#16834A]"
                    : r.tone === "rose"
                    ? "text-[#BA1A1A]"
                    : "text-[#18181B]"
                }`}
              >
                {r.display}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#E7E7EB] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  r.tone === "emerald"
                    ? "bg-[#16834A]"
                    : r.tone === "rose"
                    ? "bg-[#BA1A1A]"
                    : "bg-[#5145CD]"
                }`}
                style={{ width: `${Math.max(4, r.pct)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
