"use client";

import * as React from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Sparkles,
  Circle,
  Zap,
  Calendar,
} from "lucide-react";
import {
  MentorProfileData,
  TrustPillar,
  ServiceApproval,
  DispatchOffer,
  MentorBooking,
  SessionReport,
  FinancialLedgerRecord,
  MentorFairnessSnapshot,
  formatINR,
  getServiceById,
} from "../types";
import {
  ADVANCEMENT_REQUIREMENTS,
  PUBLIC_MENTOR_DISPLAY_RULES,
  calculateApprovedCommercialSplit,
} from "@/config";
import { AnimatedNumber } from "@/components/ui/motion";

interface OverviewViewProps {
  profile: MentorProfileData;
  isApplicantMode: boolean;
  trustPillars: TrustPillar[];
  serviceApprovals: ServiceApproval[];
  dispatchOffers: DispatchOffer[];
  bookings: MentorBooking[];
  reports: SessionReport[];
  ledger: FinancialLedgerRecord[];
  completedSessionsCount?: number;
  averageRating?: number;
  reviewCount?: number;
  fairnessSnapshot?: MentorFairnessSnapshot | null;
  onNavigate: (route: string, recordId?: string) => void;
}

export function OverviewView({
  profile,
  isApplicantMode,
  trustPillars,
  serviceApprovals,
  dispatchOffers,
  bookings,
  reports,
  ledger,
  completedSessionsCount = 0,
  averageRating = 0,
  reviewCount = 0,
  fairnessSnapshot = null,
  onNavigate,
}: OverviewViewProps) {
  const firstName = (profile.displayName || "Mentor").split(" ")[0];

  const pendingOffers = dispatchOffers.filter((o) => o.status === "Pending");
  const upcomingBookings = bookings.filter(
    (b) => b.status === "Ready to Join" || b.status === "Confirmed"
  );
  const urgentBooking = bookings.find((b) => b.status === "Ready to Join");

  const dueReports = reports.filter(
    (r) =>
      r.status === "Report pending" ||
      r.status === "Report delayed" ||
      r.status === "Revision requested"
  );
  const deliveredReports = reports.filter(
    (r) => r.status === "Report delivered"
  ).length;
  const totalFinishedReports =
    deliveredReports + dueReports.filter((r) => r.status === "Report delayed").length;
  const reportSlaRate =
    totalFinishedReports > 0
      ? Math.round((deliveredReports / totalFinishedReports) * 100)
      : 100;

  const netSettledPaise = ledger
    .filter((l) => l.verificationStatus !== "Refund Completed")
    .reduce((acc, l) => {
      const split = calculateApprovedCommercialSplit(
        l.mentorCalculationBasisPaise || l.grossListedPricePaise
      );
      return acc + split.mentorNetPaise + l.adjustmentPaise;
    }, 0);
  const escrowHoldPaise = ledger
    .filter(
      (l) =>
        l.verificationStatus !== "Refund Completed" &&
        l.settlementStatus.toLowerCase().includes("escrow")
    )
    .reduce((acc, l) => {
      const split = calculateApprovedCommercialSplit(
        l.mentorCalculationBasisPaise || l.grossListedPricePaise
      );
      return acc + split.mentorNetPaise;
    }, 0);

  const approvedServicesCount = serviceApprovals.filter(
    (s) => s.status === "Approved"
  ).length;
  const pillarsClearedCount = trustPillars.filter(
    (p) => p.status === "Approved" || p.status === "Passed"
  ).length;
  const fairnessScore = fairnessSnapshot?.overall_fairness_score ?? (dueReports.length === 0 ? 100 : 88);
  const showPublicRating =
    reviewCount >= PUBLIC_MENTOR_DISPLAY_RULES.minReviewsBeforeShowingRating;
  const highestWave1Expiry = pendingOffers[0]?.expiresInMinutes;

  const agendaCount =
    upcomingBookings.slice(0, 3).length +
    dueReports.slice(0, 2).length +
    pendingOffers.slice(0, 2).length;

  return (
    <div className="space-y-5">
      {/* 1. Unified Hero + 4-Metric Strip (Stitch 01_overview) */}
      <div className="rounded-2xl border border-[#E7E7EB] bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
                Good evening, {firstName}
              </h1>
              {isApplicantMode ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[#A7670B] text-[11px] font-semibold">
                  <Clock className="w-3 h-3" />
                  Applicant Mode
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#16834A] text-[11px] font-semibold">
                  ✓ {profile.employmentType === "alumni"
                    ? `Ex-${profile.pastEmployer || "Tier-1"} Verified Mentor`
                    : `${profile.verifiedCompany || "Tier-1"} Verified Mentor`}
                </span>
              )}
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] text-[#3828B5] text-[11px] font-semibold">
                80% Mentor / 20% Platform Split
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#73737C] max-w-2xl leading-relaxed">
              Accept Smart Match Waves 1 &amp; 2, review Async Roast &amp; Fix queues, and deliver 48h evidence-backed verdicts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("availability")}
              className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#E7E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#F7F7F8] transition-colors cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-[#73737C]" />
              <span>Update IST Slots</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("dispatch")}
              className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3828B5] transition-colors cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Review Live Offers ({pendingOffers.length}) →</span>
            </button>
          </div>
        </div>

        {isApplicantMode && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-[#A7670B] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Mentor Applicant Mode Active (PRD §21.1): </span>
              Paid booking claims and nodal escrow dispatches remain locked until your identity, employment proof, and at least one service qualification are approved.
            </div>
          </div>
        )}

        {/* 4 Recessed KPI Boxes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Metric 1 */}
          <button
            type="button"
            onClick={() => onNavigate("earnings")}
            className="text-left rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] hover:border-[#C7D2FE] hover:bg-white p-4 transition-colors cursor-pointer space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
              Net Settled Earnings (80%)
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-[#18181B] tracking-tight">
                <AnimatedNumber
                  value={Math.round(netSettledPaise / 100)}
                  prefix="₹"
                  indianFormat
                />
              </span>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#16834A]">
                80/20 Protected
              </span>
            </div>
            <p className="text-[11px] font-mono tabular-nums text-[#73737C]">
              {formatINR(escrowHoldPaise)} pending in 48h Escrow Hold
            </p>
          </button>

          {/* Metric 2 */}
          <button
            type="button"
            onClick={() => onNavigate("dispatch")}
            className="text-left rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] hover:border-[#C7D2FE] hover:bg-white p-4 transition-colors cursor-pointer space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
              Smart Match Dispatch Queue
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-[#18181B] tracking-tight">
                <AnimatedNumber value={pendingOffers.length} /> Live
              </span>
              <span className="rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2 py-0.5 text-[10px] font-bold text-[#3828B5]">
                Wave 1 Priority
              </span>
            </div>
            <p className="text-[11px] text-[#73737C]">
              {highestWave1Expiry
                ? `Highest match expires in ${highestWave1Expiry}m`
                : "No expiring Wave 1 holds right now"}
            </p>
          </button>

          {/* Metric 3 */}
          <button
            type="button"
            onClick={() => onNavigate("reports")}
            className="text-left rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] hover:border-[#C7D2FE] hover:bg-white p-4 transition-colors cursor-pointer space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
              48h Report SLA Rate
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-[#18181B] tracking-tight">
                {reportSlaRate}%
              </span>
              {dueReports.length === 0 ? (
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#16834A]">
                  Zero Breaches
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-[#A7670B]">
                  {dueReports.length} Due
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#73737C]">
              {deliveredReports} delivered · {dueReports.length} report{dueReports.length === 1 ? "" : "s"} due
            </p>
          </button>

          {/* Metric 4 */}
          <button
            type="button"
            onClick={() => onNavigate("performance")}
            className="text-left rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] hover:border-[#C7D2FE] hover:bg-white p-4 transition-colors cursor-pointer space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
              Public Rating &amp; Fairness
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-[#18181B] tracking-tight">
                {showPublicRating ? `${averageRating.toFixed(2)} ★` : "New"}
              </span>
              <span className="rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2 py-0.5 text-[10px] font-bold text-[#3828B5]">
                Review #1 Visible
              </span>
            </div>
            <p className="text-[11px] text-[#73737C]">
              {fairnessScore}/100 8-Criteria Fairness Index
            </p>
          </button>
        </div>
      </div>

      {/* 2. Immediate Session Attention Card */}
      {urgentBooking && (
        <div className="rounded-2xl border border-[#E7E7EB] border-l-4 border-l-[#5145CD] bg-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#3828B5]">
              <Sparkles className="w-3 h-3 text-[#6B38D4]" />
              Server Join Authorized · T-10M Meet Gate Unlocked
            </span>
            <h2 className="text-base font-bold text-[#18181B]">
              {urgentBooking.bookingRef} · {getServiceById(urgentBooking.serviceId).name}
            </h2>
            <p className="text-xs text-[#73737C] flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#18181B]">{urgentBooking.studentName}</span>
              <span>•</span>
              <span className="font-mono">{urgentBooking.scheduledDate} · {urgentBooking.scheduledTime} IST</span>
              {urgentBooking.prepBrief?.status === "submitted" && (
                <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#16834A]">
                  Pre-Brief Submitted ✓
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("bookings", urgentBooking.id)}
              className="tactile rounded-xl border border-[#E7E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#F7F7F8] cursor-pointer"
            >
              View Pre-Brief
            </button>
            <button
              type="button"
              onClick={() => onNavigate("sessions", urgentBooking.id)}
              className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-bold text-white hover:bg-[#3828B5] cursor-pointer"
            >
              <span>Launch Live Console</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 3. Lower 12-Col Split: Confirmed Agenda & Action Queues (8) + Accreditation & Advancement (4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 8 Cols: Confirmed Agenda & Action Queues */}
        <div className="lg:col-span-8 rounded-2xl border border-[#E7E7EB] bg-white p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#18181B]">
              Confirmed Agenda &amp; Action Queues
            </h2>
            <span className="text-xs font-medium text-[#73737C] font-mono">
              {agendaCount} Active Items
            </span>
          </div>

          {agendaCount === 0 ? (
            <div className="p-8 text-center text-xs text-[#73737C] bg-[#F7F7F8] border border-[#E7E7EB] rounded-xl">
              You have no upcoming sessions, overdue deliverables, or pending Wave 1 offers right now.
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingBookings.slice(0, 3).map((b) => {
                const service = getServiceById(b.serviceId);
                return (
                  <div
                    key={b.id}
                    className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#EEF2FF] border border-[#C7D2FE] px-2 py-0.5 font-mono text-[10px] font-bold text-[#3828B5]">
                          {b.scheduledDate} · {b.scheduledTime}
                        </span>
                        <span className="text-xs font-bold text-[#18181B] truncate">
                          {b.studentName} ({b.bookingRef})
                        </span>
                      </div>
                      <p className="text-[11px] text-[#73737C] truncate">
                        {service.id} {service.name} • Pre-Brief:{" "}
                        <span className="font-semibold text-[#18181B]">
                          {b.prepBrief?.status || "Pending"}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate("sessions", b.id)}
                      className="tactile shrink-0 rounded-xl border border-[#E7E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#18181B] hover:border-[#C7D2FE] hover:text-[#3828B5] cursor-pointer self-start sm:self-center"
                    >
                      Open Console
                    </button>
                  </div>
                );
              })}

              {dueReports.slice(0, 2).map((r) => {
                const service = getServiceById(r.serviceId);
                return (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-[#A7670B]">
                          48h Deliverable SLA
                        </span>
                        <span className="text-xs font-bold text-[#18181B] truncate">
                          {r.bookingRef} • {service.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#73737C]">
                        {r.studentName} • {r.slaRemainingLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate("reports", r.id)}
                      className="tactile shrink-0 rounded-xl bg-[#5145CD] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#3828B5] cursor-pointer self-start sm:self-center"
                    >
                      Deliver Report
                    </button>
                  </div>
                );
              })}

              {pendingOffers.slice(0, 2).map((o) => {
                const service = getServiceById(o.serviceId);
                return (
                  <div
                    key={o.id}
                    className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#F5F3FF] border border-[#DDD6FE] px-2 py-0.5 font-mono text-[10px] font-bold text-[#6B38D4]">
                          Smart Match · {o.wave} ({o.expiresInMinutes}m left)
                        </span>
                        <span className="text-xs font-bold text-[#18181B] truncate">
                          {service.id} {service.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#73737C] truncate">
                        Candidate: {o.studentAlias} • {o.goalSummary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate("dispatch", o.id)}
                      className="tactile shrink-0 rounded-xl bg-[#5145CD] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#3828B5] cursor-pointer self-start sm:self-center"
                    >
                      Review Offer
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 4 Cols: Accreditation + Tier Advancement */}
        <div className="lg:col-span-4 space-y-5">
          {/* Card A: Accreditation & Fairness Progress */}
          <div className="rounded-2xl border border-[#E7E7EB] bg-white p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#18181B]">
              Accreditation &amp; 8-Criteria Fairness
            </h3>

            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#73737C]">4-Pillar Trust Audit</span>
                  <span className={`font-semibold ${pillarsClearedCount >= 4 ? "text-[#16834A]" : "text-[#A7670B]"}`}>
                    {pillarsClearedCount}/4 Cleared
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#E7E7EB] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#16834A]"
                    style={{ width: `${Math.min(100, Math.round((pillarsClearedCount / 4) * 100))}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#73737C]">Approved Services</span>
                  <span className="font-mono font-bold text-[#18181B]">{approvedServicesCount}/10</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#E7E7EB] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#5145CD]"
                    style={{ width: `${Math.min(100, approvedServicesCount * 10)}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#73737C]">Fairness Index</span>
                  <span className="font-mono font-bold text-[#3828B5]">{fairnessScore}/100</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#E7E7EB] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#5145CD]"
                    style={{ width: `${Math.min(100, fairnessScore)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E7E7EB]">
              <button
                type="button"
                onClick={() => onNavigate("performance")}
                className="text-xs font-semibold text-[#5145CD] hover:text-[#3828B5] hover:underline cursor-pointer"
              >
                Inspect Fairness Scorecard →
              </button>
            </div>
          </div>

          {/* Card B: Level-2 Advancement Checklist */}
          <div className="rounded-2xl border border-[#E7E7EB] bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#18181B]">
              Tier 1 → Level-2 Advancement
            </h3>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#73737C]">
                  {completedSessionsCount >= ADVANCEMENT_REQUIREMENTS.requiredCompletedSessions ? (
                    <CheckCircle2 className="w-4 h-4 text-[#16834A] shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#5145CD] shrink-0" />
                  )}
                  <span>Completed Sessions</span>
                </span>
                <span className="font-mono font-bold text-[#18181B]">
                  {completedSessionsCount}/{ADVANCEMENT_REQUIREMENTS.requiredCompletedSessions}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#73737C]">
                  {averageRating >= 4.5 && reviewCount >= 1 ? (
                    <CheckCircle2 className="w-4 h-4 text-[#16834A] shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#73737C] shrink-0" />
                  )}
                  <span>Public Rating (&ge; 4.5)</span>
                </span>
                <span className="font-mono font-bold text-[#16834A]">
                  {reviewCount > 0 ? `${averageRating.toFixed(2)} ★` : "New"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#73737C]">
                  <CheckCircle2 className="w-4 h-4 text-[#16834A] shrink-0" />
                  <span>48h Report SLA</span>
                </span>
                <span className="font-mono font-bold text-[#18181B]">{reportSlaRate}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
