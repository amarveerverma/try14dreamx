"use client";

import * as React from "react";
import {
  AI_QUALIFICATION_THRESHOLDS,
  MENTOR_PAYOUT_PERCENT,
  MIN_MENTOR_YOE,
  MVP_SERVICES_LIST,
  PLATFORM_COMMISSION_PERCENT,
  calculateApprovedCommercialSplit,
} from "@/config";
import type { ServiceCode } from "@/lib/supabase/types";
import { CheckCircle2, Clock, Layers, Lock, Sparkles } from "lucide-react";
import type {
  OnboardingDraftFormState,
  ServiceApprovalRecord,
  ServiceAssessmentRecord,
} from "./types";

interface Step5ServicesProps {
  state: OnboardingDraftFormState;
  approvals: ServiceApprovalRecord[];
  assessments: ServiceAssessmentRecord[];
  onChange: (patch: Partial<OnboardingDraftFormState>) => void;
}

function resolveServiceQualificationBadge(
  code: ServiceCode,
  approvals: ServiceApprovalRecord[],
  assessments: ServiceAssessmentRecord[]
): { label: string; className: string } {
  const approval = approvals.find((a) => a.service_code === code);
  if (approval?.status === "approved") {
    return {
      label: approval.active_for_bookings
        ? "Approved • Active"
        : "Approved (Inactive Until Gates Complete)",
      className: "bg-emerald-50 text-[#16834a] border-emerald-200",
    };
  }
  if (approval?.status === "rejected") {
    return {
      label: "Not Approved",
      className: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }

  const latestAssess = assessments.find((a) => a.service_code === code);
  if (latestAssess) {
    switch (latestAssess.status) {
      case "passed":
      case "approved":
        return {
          label: `AI Passed (${latestAssess.total_score ?? 0}%)`,
          className: "bg-emerald-50 text-[#16834a] border-emerald-200",
        };
      case "human_review":
        return {
          label: `Trust Desk Review (${latestAssess.total_score ?? 0}%)`,
          className: "bg-amber-50 text-amber-800 border-amber-200",
        };
      case "appealed":
        return {
          label: "Appeal Under Review",
          className: "bg-indigo-50 text-[#5145cd] border-indigo-200",
        };
      case "failed":
        return {
          label: `Not Qualified (${latestAssess.total_score ?? 0}%)`,
          className: "bg-rose-50 text-rose-700 border-rose-200",
        };
      default:
        break;
    }
  }

  return {
    label: "Qualification Required",
    className: "bg-[#fafafc] text-[#66666f] border-[#e7e7eb]",
  };
}

export function Step5Services({
  state,
  approvals,
  assessments,
  onChange,
}: Step5ServicesProps) {
  const toggleService = (code: ServiceCode) => {
    const exists = state.selectedServices.includes(code);
    onChange({
      selectedServices: exists
        ? state.selectedServices.filter((c) => c !== code)
        : [...state.selectedServices, code],
    });
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#e7e7eb]">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6b4c3b] bg-[#f6f1ed] px-2.5 py-0.5 rounded-full">
          Step 5 of 10 • Canonical Services Catalogue (A01–A04 &amp; Live 1:1)
        </span>
        <h2 className="text-2xl font-extrabold tracking-tight text-[#171717] mt-2">
          Service Selection
        </h2>
        <p className="text-xs sm:text-sm text-[#66666f] mt-1">
          Select the standardized DreamX services (Async Roast A01–A04 + Live 1:1 S02, S05–S10) you want to deliver. Platform commission is{" "}
          <strong>{PLATFORM_COMMISSION_PERCENT}%</strong> on approved list price — you earn{" "}
          <strong>{MENTOR_PAYOUT_PERCENT}% net</strong> without dilution from candidate discounts. Selecting a service does{" "}
          <strong>not</strong> activate it; each selected service requires verification &amp; AI qualification in Steps 6–7.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {MVP_SERVICES_LIST.map((svc) => {
          const isSelected = state.selectedServices.includes(svc.code);
          const split = calculateApprovedCommercialSplit(svc.listPricePaise);
          const qualBadge = resolveServiceQualificationBadge(
            svc.code,
            approvals,
            assessments
          );
          const hasSavedDraft = Boolean(
            state.inProgressAssessments?.[svc.code]?.answers &&
              Object.keys(state.inProgressAssessments[svc.code].answers || {})
                .length > 0
          );

          return (
            <div
              key={svc.code}
              className={`rounded-2xl border p-5 transition-all ${
                isSelected
                  ? "border-[#5145cd] bg-[#5145cd]/[0.03] shadow-2xs"
                  : "border-[#e7e7eb] bg-white hover:border-zinc-300"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#171717] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                      {svc.code}
                    </span>
                    <span className="text-xs font-semibold text-[#66666f]">
                      {svc.category} • {svc.format}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#66666f]">
                      <Clock className="h-3.5 w-3.5" /> {svc.durationMinutes === 0 ? "Slot-free Async" : `${svc.durationMinutes} min`}
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-[#171717]">
                    {svc.mvpDisplayTitle}
                  </h3>
                  <p className="text-xs text-[#474554] leading-relaxed">
                    {svc.shortDescription}
                  </p>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleService(svc.code)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                      isSelected
                        ? "bg-[#5145cd] text-white"
                        : "border border-[#e7e7eb] bg-[#fafafc] text-[#171717] hover:bg-zinc-100"
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Selected</span>
                      </>
                    ) : (
                      <>
                        <Layers className="h-3.5 w-3.5" />
                        <span>Select Service</span>
                      </>
                    )}
                  </button>

                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${qualBadge.className}`}
                  >
                    {hasSavedDraft && qualBadge.label === "Qualification Required"
                      ? "Assessment In Progress"
                      : qualBadge.label}
                  </span>
                </div>
              </div>

              {/* Deliverables, Eligibility & Commercial Split */}
              <div className="mt-4 pt-3.5 border-t border-[#e7e7eb] grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-[#fafafc] border border-[#e7e7eb] p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#66666f]">
                    48h Deliverable
                  </div>
                  <div className="mt-1 font-medium text-[#171717]">
                    {svc.deliverable}
                  </div>
                </div>

                <div className="rounded-xl bg-[#fafafc] border border-[#e7e7eb] p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#66666f]">
                    Eligibility &amp; Gate
                  </div>
                  <div className="mt-1 text-[#474554] flex items-start gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-[#6b4c3b] shrink-0 mt-0.5" />
                    <span>
                      {MIN_MENTOR_YOE}+ YoE + Pedigree + AI Qualification (&ge;
                      {AI_QUALIFICATION_THRESHOLDS.autoApproveScore}%)
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-3 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      Mentor Payout ({MENTOR_PAYOUT_PERCENT}%)
                    </div>
                    <div className="text-base font-extrabold text-[#16834a] mt-0.5 tabular-nums">
                      ₹{Math.round(split.mentorNetPaise / 100)}
                    </div>
                    <div className="text-[10px] text-emerald-700">
                      List ₹{Math.round(split.listPricePaise / 100)} •{" "}
                      {PLATFORM_COMMISSION_PERCENT}% fee ₹
                      {Math.round(split.platformFeePaise / 100)}
                    </div>
                  </div>
                  <Sparkles className="h-4 w-4 text-emerald-600 shrink-0" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
