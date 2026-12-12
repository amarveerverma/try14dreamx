"use client";

import * as React from "react";
import { StatusBadge } from "../StatusBadge";
import { FairnessScorecardPanel } from "../FairnessScorecardPanel";
import {
  MentorFairnessSnapshot,
  MentorProfileData,
  ServiceAssessmentSummary,
  SessionReport,
  getServiceById,
  getToneForStatus,
} from "../types";
import {
  ADVANCEMENT_REQUIREMENTS,
  PUBLIC_MENTOR_DISPLAY_RULES,
} from "@/config";
import {
  Star,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Award,
  Sparkles,
} from "lucide-react";

interface PerformanceViewProps {
  profile: MentorProfileData;
  accountStatus: string;
  completedSessionsCount: number;
  totalBookingsCount: number;
  cancellationCount: number;
  noShowCount: number;
  responseSlaMinutes: number;
  reviewCount: number;
  averageRating: number;
  reports: SessionReport[];
  serviceAssessments: ServiceAssessmentSummary[];
  fairnessSnapshot?: MentorFairnessSnapshot | null;
  onNavigate: (tab: string) => void;
}

export function PerformanceView({
  profile,
  accountStatus,
  completedSessionsCount,
  totalBookingsCount,
  cancellationCount,
  noShowCount,
  responseSlaMinutes,
  reviewCount,
  averageRating,
  reports,
  serviceAssessments,
  fairnessSnapshot = null,
  onNavigate,
}: PerformanceViewProps) {
  const deliveredReports = reports.filter(
    (r) => r.status === "Report delivered"
  ).length;
  const delayedReports = reports.filter(
    (r) => r.status === "Report delayed"
  ).length;
  const reportSlaRate =
    deliveredReports + delayedReports > 0
      ? Math.round((deliveredReports / (deliveredReports + delayedReports)) * 100)
      : 100;

  const noShowRate =
    totalBookingsCount > 0
      ? Math.round((noShowCount / totalBookingsCount) * 1000) / 10
      : 0;
  const cancelRate =
    totalBookingsCount > 0
      ? Math.round((cancellationCount / totalBookingsCount) * 1000) / 10
      : 0;

  const showPublicNumericRating =
    reviewCount >= PUBLIC_MENTOR_DISPLAY_RULES.minReviewsBeforeShowingRating;

  const milestonePct = Math.min(
    100,
    Math.round(
      (completedSessionsCount /
        ADVANCEMENT_REQUIREMENTS.requiredCompletedSessions) *
        100
    )
  );

  return (
    <div className="space-y-5">
      {/* 1. Header Banner (Stitch 11_performance) */}
      <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-semibold text-[#16834A]">
                ✓ Public Rating Active From Review #1 (Zero 5-review waiting lock)
              </span>
              <StatusBadge
                label={`Standing: ${accountStatus}`}
                tone={getToneForStatus(accountStatus)}
              />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
              Performance, Reliability &amp; 8-Criteria Fairness
            </h1>
            <p className="text-xs sm:text-sm text-[#73737C]">
              Live reliability, SLA delivery, candidate review thresholds, and AI qualification calibration for {profile.displayName}.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("advancement")}
            className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3828B5] shrink-0 cursor-pointer"
          >
            <Award className="h-4 w-4" />
            <span>Open Advancement Checklist ({milestonePct}%)</span>
          </button>
        </div>
      </div>

      {/* 2. 4-Column KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
            <span>Completed Sessions</span>
            <CheckCircle2 className="h-4 w-4 text-[#5145CD]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#18181B] tabular-nums">
            {completedSessionsCount}
          </div>
          <div className="text-[11px] text-[#73737C]">
            Out of {totalBookingsCount} total booking(s) · {milestonePct}% to Level-2
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
            <span>Public Rating Status</span>
            <Star className="h-4 w-4 text-[#16834A]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#18181B] tabular-nums">
            {showPublicNumericRating ? `${averageRating.toFixed(2)} ★ Live` : "New"}
          </div>
          <div className="text-[11px] text-[#73737C]">
            {showPublicNumericRating
              ? `${reviewCount} blind review${reviewCount === 1 ? "" : "s"} · Visible immediately`
              : "Visible publicly after 1st verified review (0/1 collected)"}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
            <span>48h Report SLA Rate</span>
            <Clock className="h-4 w-4 text-[#5145CD]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#18181B] tabular-nums">
            {reportSlaRate}%
          </div>
          <div className="text-[11px] text-[#73737C]">
            {deliveredReports} on-time · {delayedReports} delayed · Avg {responseSlaMinutes}m
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
            <span>Reliability &amp; Attendance</span>
            <AlertTriangle className="h-4 w-4 text-[#16834A]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#18181B] tabular-nums">
            {noShowRate}% no-show
          </div>
          <div className="text-[11px] text-[#73737C]">
            Cancel rate {cancelRate}% ({cancellationCount} mentor cancellations)
          </div>
        </div>
      </div>

      {/* 3. 12-Col Split: 8-Criteria Fairness Scorecard (7) + AI Qualification Scoreboard (5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          {fairnessSnapshot ? (
            <FairnessScorecardPanel snapshot={fairnessSnapshot} />
          ) : (
            <div className="rounded-2xl bg-white border border-[#E7E7EB] p-6 text-xs text-[#73737C]">
              8-Criteria Fairness Scorecard populates automatically once sessions and reports are recorded.
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#6B38D4]" />
              <h3 className="text-sm font-bold text-[#18181B]">
                AI Qualification Scoreboard
              </h3>
            </div>
            <p className="text-[11px] text-[#3828B5] font-medium mt-0.5">
              40% Challenger · 35% Coaching · 25% Alignment
            </p>
          </div>

          {serviceAssessments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E7E7EB] bg-[#F7F7F8] p-6 text-center text-xs text-[#73737C]">
              Complete an AI service qualification in My Services to view breakdown scores.
            </div>
          ) : (
            <div className="space-y-2.5">
              {serviceAssessments.map((assess) => {
                const svc = getServiceById(assess.serviceCode);
                return (
                  <div
                    key={assess.id}
                    className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#18181B] truncate">
                        {assess.serviceCode} — {svc.name}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs font-bold text-[#3828B5] tabular-nums">
                          {assess.weightedScore !== null
                            ? `${assess.weightedScore.toFixed(1)}/100`
                            : "Pending"}
                        </span>
                        <StatusBadge
                          label={assess.status}
                          tone={getToneForStatus(assess.status)}
                          size="sm"
                        />
                      </div>
                    </div>

                    {assess.challengerScore !== null && (
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#73737C] tabular-nums">
                        <span>Challenger: {assess.challengerScore.toFixed(1)}</span>
                        <span>Coaching: {(assess.coachingScore ?? 0).toFixed(1)}</span>
                        <span>Alignment: {(assess.alignmentScore ?? 0).toFixed(1)}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
