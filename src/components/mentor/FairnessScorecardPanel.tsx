"use client";

import * as React from "react";
import { ShieldCheck, TrendingUp, Scale } from "lucide-react";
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
      value: `${criteria.report_completion_rate}%`,
      hint: "Submitted structured deliverables",
    },
    {
      label: "2. 48h Report SLA",
      value: `${criteria.sla_compliance_rate}%`,
      hint:
        comparison.prev_sla_rate !== null
          ? `30d delta: ${comparison.sla_delta >= 0 ? "+" : ""}${comparison.sla_delta}%`
          : "On-time report ratio",
    },
    {
      label: "3. Feedback Specificity",
      value: `${criteria.feedback_quality_score}%`,
      hint: "Actionable summary depth",
    },
    {
      label: "4. Candidate Satisfaction",
      value: `${criteria.student_satisfaction_score}%`,
      hint: "Decoupled from Not-Ready verdicts",
    },
    {
      label: "5. Evidence Citation Rate",
      value: `${criteria.evidence_score}%`,
      hint: "Weaknesses backed by concrete examples",
    },
    {
      label: "6. Valid Complaints",
      value: `${criteria.valid_complaints_count}`,
      hint: "Upheld dispute resolutions",
    },
    {
      label: "7. Candidate Repeat Rate",
      value: `${criteria.repeat_rate}%`,
      hint: "Returning students",
    },
    {
      label: "8. Evaluation Consistency",
      value: `${criteria.evaluation_consistency_score}%`,
      hint: "Rubric calibration stability",
    },
  ];

  return (
    <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#5145CD]" />
            <h3 className="text-sm font-bold text-[#171717]">
              8-Criteria Mentor Quality &amp; Fairness Scorecard
            </h3>
          </div>
          <p className="mt-1 text-xs text-[#52525B]">
            Honest &quot;Not Ready Yet&quot; verdicts never penalize your satisfaction or fairness score.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-4 py-2 shrink-0">
          <ShieldCheck className="h-4 w-4 text-[#5145CD]" />
          <div className="text-right">
            <div className="text-[10px] font-bold uppercase text-[#3828B5]">
              Fairness Index
            </div>
            <div className="text-lg font-bold font-mono text-[#171717] tabular-nums">
              {overall_fairness_score} / 100
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {rows.map((r) => (
          <div
            key={r.label}
            className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3.5 space-y-1"
          >
            <div className="text-[11px] font-semibold text-[#52525B]">{r.label}</div>
            <div className="text-lg font-bold font-mono text-[#171717] tabular-nums">
              {r.value}
            </div>
            <div className="text-[10px] text-[#71717A] flex items-center gap-1">
              <TrendingUp className="h-3 w-3 text-[#5145CD] shrink-0" />
              <span className="truncate">{r.hint}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
