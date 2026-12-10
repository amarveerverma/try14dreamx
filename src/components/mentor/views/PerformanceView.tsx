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
  BarChart3,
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
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl bg-white border border-[#e7e7eb] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge
                label={`Account Standing: ${accountStatus}`}
                tone={getToneForStatus(accountStatus)}
              />
              <StatusBadge
                label={`${completedSessionsCount} / ${ADVANCEMENT_REQUIREMENTS.requiredCompletedSessions} Level-2 Sessions`}
                tone="primary"
              />
            </div>
            <h2 className="mt-2 text-lg font-bold text-[#171717]">
              Quality & Operations Performance
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#66666f]">
              Live reliability, SLA delivery, candidate review thresholds, and AI service qualification scores for {profile.displayName}.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("advancement")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#5145cd] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4035b3] shrink-0"
          >
            <Award className="h-4 w-4" />
            <span>Open Advancement Checklist</span>
          </button>
        </div>

        {/* 25-Session Progress Bar */}
        <div className="mt-5 rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#171717]">
              Progress Toward Advanced Mentor Milestone (25 Completed Sessions)
            </span>
            <span className="text-[#5145cd]">{milestonePct}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-zinc-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#5145cd] transition-all"
              style={{ width: `${milestonePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-[#e7e7eb] p-5">
          <div className="flex items-center justify-between text-xs text-[#66666f]">
            <span>Completed Sessions</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#171717] tabular-nums">
            {completedSessionsCount}
          </div>
          <div className="mt-1 text-[11px] text-[#66666f]">
            Out of {totalBookingsCount} total booking(s)
          </div>
        </div>

        <div className="rounded-xl bg-white border border-[#e7e7eb] p-5">
          <div className="flex items-center justify-between text-xs text-[#66666f]">
            <span>Public Rating Status</span>
            <Star className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#171717] tabular-nums">
            {showPublicNumericRating ? `${averageRating.toFixed(2)} ★` : "New"}
          </div>
          <div className="mt-1 text-[11px] text-[#66666f]">
            {showPublicNumericRating
              ? `Visible publicly (${reviewCount} verified ${reviewCount === 1 ? "review" : "reviews"})`
              : "Visible publicly after your 1st verified review (0/1 collected)"}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-[#e7e7eb] p-5">
          <div className="flex items-center justify-between text-xs text-[#66666f]">
            <span>48h Report SLA Rate</span>
            <Clock className="h-4 w-4 text-[#5145cd]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#171717] tabular-nums">
            {reportSlaRate}%
          </div>
          <div className="mt-1 text-[11px] text-[#66666f]">
            {deliveredReports} on-time • {delayedReports} delayed • Avg response{" "}
            {responseSlaMinutes}m
          </div>
        </div>

        <div className="rounded-xl bg-white border border-[#e7e7eb] p-5">
          <div className="flex items-center justify-between text-xs text-[#66666f]">
            <span>Reliability & Attendance</span>
            <AlertTriangle className="h-4 w-4 text-zinc-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#171717] tabular-nums">
            {noShowRate}% no-show
          </div>
          <div className="mt-1 text-[11px] text-[#66666f]">
            Cancel rate {cancelRate}% ({cancellationCount} mentor cancellations)
          </div>
        </div>
      </div>

      {/* 8-Criteria Fairness Scorecard */}
      <FairnessScorecardPanel snapshot={fairnessSnapshot} />

      {/* AI Service Qualification Breakdown */}
      <div className="rounded-xl bg-white border border-[#e7e7eb] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#5145cd]" />
            <h3 className="text-sm font-bold text-[#171717]">
              AI Qualification Scoreboard
            </h3>
          </div>
          <span className="text-xs text-[#66666f]">
            Weights: 40% Challenger • 35% Coaching • 25% Alignment
          </span>
        </div>

        {serviceAssessments.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#e7e7eb] bg-[#fafafc] p-6 text-center text-xs text-[#66666f]">
            Complete your first AI service qualification in the My Services tab to view competency dimension scores here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {serviceAssessments.map((assess) => {
              const svc = getServiceById(assess.serviceCode);
              return (
                <div
                  key={assess.id}
                  className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#171717] flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[#5145cd]" />
                      {assess.serviceCode} • {svc.name}
                    </span>
                    <StatusBadge
                      label={assess.status}
                      tone={getToneForStatus(assess.status)}
                    />
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-bold text-[#171717] tabular-nums">
                      {assess.weightedScore !== null
                        ? `${assess.weightedScore.toFixed(1)} / 100`
                        : "Pending"}
                    </span>
                    <span className="text-[11px] text-[#66666f]">
                      Attempt #{assess.attemptNumber}
                    </span>
                  </div>
                  {assess.challengerScore !== null && (
                    <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] text-[#66666f]">
                      <div className="rounded bg-white border border-[#e7e7eb] px-2 py-1">
                        Challenger:{" "}
                        <strong className="text-[#171717]">
                          {assess.challengerScore.toFixed(1)}
                        </strong>
                      </div>
                      <div className="rounded bg-white border border-[#e7e7eb] px-2 py-1">
                        Coaching:{" "}
                        <strong className="text-[#171717]">
                          {(assess.coachingScore ?? 0).toFixed(1)}
                        </strong>
                      </div>
                      <div className="rounded bg-white border border-[#e7e7eb] px-2 py-1">
                        Alignment:{" "}
                        <strong className="text-[#171717]">
                          {(assess.alignmentScore ?? 0).toFixed(1)}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
