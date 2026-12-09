"use client";

import * as React from "react";
import Link from "next/link";
import {
  Sparkles,
  ArrowRight,
  Video,
  Clock,
  Calendar,
  AlertTriangle,
  FileCheck2,
  CheckCircle2,
  TrendingUp,
  Shield,
  Zap,
  Target,
  ExternalLink,
  Lock,
  Gift,
  Wallet,
} from "lucide-react";
import {
  StudentProfileData,
  ReadinessDimension,
  StudentBooking,
  StudentReport,
  JourneyStage,
  MembershipData,
  calculateReadinessScore,
} from "../types";
import { StatusBadge } from "@/components/mentor/StatusBadge";
import { SERVICES_CATALOGUE, formatINR } from "@/components/mentor/types";
import { MotionCard, AnimatedNumber } from "@/components/ui/motion";

export interface StudentReferralStrip {
  walletBalancePaise: number;
  unscratchedCount: number;
  comebackCreditPaise: number;
  comebackDaysLeft: number | null;
}

interface StudentOverviewViewProps {
  profile: StudentProfileData;
  dimensions: ReadinessDimension[];
  bookings: StudentBooking[];
  reports: StudentReport[];
  journeyStages: JourneyStage[];
  membership: MembershipData;
  referralStrip?: StudentReferralStrip;
  onNavigate: (tab: string, recordId?: string) => void;
  onStartBooking: (serviceId: string) => void;
  onOpenOnboarding?: () => void;
  onJoinSessionToast: (bookingRef: string) => void;
}

export function StudentOverviewView({
  profile,
  dimensions,
  bookings,
  reports,
  journeyStages,
  membership,
  referralStrip,
  onNavigate,
  onStartBooking,
  onJoinSessionToast,
}: StudentOverviewViewProps) {
  const readiness = calculateReadinessScore(
    dimensions,
    profile.segment,
    profile.portfolioNotApplicable
  );

  const needsDecisionBooking = bookings.find((b) => b.status === "Needs Decision");
  const urgentBooking =
    bookings.find((b) => b.status === "Ready to Join") ||
    bookings.find((b) => b.status === "Upcoming");

  const currentStage =
    journeyStages.find((s) => s.status === "Current Stage") || journeyStages[0];

  const deliveredReportsCount = reports.filter((r) => r.status === "Report delivered").length;

  return (
    <div className="space-y-6 max-w-6xl">
      {/* 0. Reward, Scratch Card & Expiry Strip */}
      {referralStrip &&
        (referralStrip.unscratchedCount > 0 || referralStrip.walletBalancePaise > 0) && (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-emerald-50/70 border border-[#E6E4FE] border-l-4 border-l-[#8B5CF6] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center shrink-0">
                {referralStrip.unscratchedCount > 0 ? (
                  <Gift className="w-4 h-4" />
                ) : (
                  <Wallet className="w-4 h-4" />
                )}
              </div>
              <div className="space-y-0.5 text-xs">
                <div className="font-extrabold text-[#0F172A]">
                  {referralStrip.unscratchedCount > 0
                    ? `${referralStrip.unscratchedCount} Unscratched Referral Card${
                        referralStrip.unscratchedCount > 1 ? "s" : ""
                      } Waiting — Win up to ₹100!`
                    : `DreamX Wallet Credit Active: ₹${Math.round(
                        referralStrip.walletBalancePaise / 100
                      )} Ready for Checkout`}
                </div>
                <p className="text-[#475569]">
                  {referralStrip.comebackCreditPaise > 0
                    ? `Includes ₹${Math.round(
                        referralStrip.comebackCreditPaise / 100
                      )} Comeback Pass${
                        referralStrip.comebackDaysLeft !== null
                          ? ` (${referralStrip.comebackDaysLeft}d left)`
                          : ""
                      } · Usable on ₹499+ bookings.`
                    : `Wallet Balance: ₹${Math.round(
                        referralStrip.walletBalancePaise / 100
                      )} · Redeem directly on your next mentorship booking.`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("referrals")}
              className="tactile tactile-target px-4 py-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white font-bold text-xs shadow-xs shrink-0 cursor-pointer"
            >
              {referralStrip.unscratchedCount > 0 ? "Scratch & Claim →" : "Open Refer & Earn →"}
            </button>
          </div>
        )}

      {/* 1. Decision Alert Banner (Mentor Cancelled Choice / Held Payment / Smart Match Timeout) */}
      {needsDecisionBooking && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold text-sm text-amber-950">
                {needsDecisionBooking.cancelledByRole === "mentor"
                  ? `Action Required: Mentor Cancelled Session (${needsDecisionBooking.bookingRef})`
                  : needsDecisionBooking.isHeld
                  ? `Action Required: Complete Payment for Held Slot (${needsDecisionBooking.bookingRef})`
                  : `Action Required: Smart Match 2-Hour Window Elapsed (${needsDecisionBooking.bookingRef})`}
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">
                {needsDecisionBooking.cancelledByRole === "mentor"
                  ? "Your mentor had to cancel this session. DreamX never auto-reassigns without your approval—pick a free replacement slot or request a 100% Razorpay refund."
                  : needsDecisionBooking.isHeld
                  ? "Your selected slot is temporarily held. Complete Razorpay checkout before the hold timer expires to confirm your booking."
                  : "No mentor claimed within the 2-hour window. DreamX never auto-reschedules your slot without explicit consent. Choose an open alternative slot or take an instant 100% full refund."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("bookings", needsDecisionBooking.id)}
            className="tactile tactile-target px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs tracking-wide shadow-xs transition-all shrink-0 cursor-pointer"
          >
            {needsDecisionBooking.isHeld ? "Complete Checkout →" : "Choose Slot or 100% Refund →"}
          </button>
        </div>
      )}

      {/* 2. Welcome & Hero Header */}
      <MotionCard className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6366F1] bg-[#EEF2FF] px-2.5 py-0.5 rounded-md font-mono border border-[#E6E4FE]">
              {profile.segment}
            </span>
            <span className="text-xs text-[#475569] font-mono">• Target: {profile.targetRole}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
            Welcome back, {profile.firstName}!
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] max-w-2xl leading-relaxed">
            Your readiness score is calculated across 8 PRD dimensions from verified mentor diagnostic reports.
          </p>
        </div>

        {/* Readiness Score Big Pill */}
        <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#F9F9FB] border border-[#E2E8F0] shrink-0">
          <div className="text-right">
            <div className="text-xs font-bold text-[#475569] uppercase tracking-wider">
              Readiness Score
            </div>
            <div className="text-[11px] text-[#475569]">
              {readiness.assessedCount} of {readiness.applicableCount} Assessed
            </div>
          </div>
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white flex flex-col items-center justify-center font-extrabold shadow-lg shadow-[#6366F1]/25">
            <span className="text-2xl leading-none font-mono">
              {typeof readiness.overallScore === "number" ? (
                <AnimatedNumber value={readiness.overallScore} />
              ) : (
                "--"
              )}
            </span>
            <span className="text-[9px] uppercase tracking-wider text-[#E6E4FE] mt-0.5">/ 100</span>
          </div>
        </div>
      </MotionCard>

      {/* 3. Next Session Attention Card */}
      {urgentBooking && (
        <MotionCard className="border-[#6366F1]/30 bg-gradient-to-r from-[#EEF2FF] to-[#F5F3FF] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#6366F1] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#6366F1]/25">
              <Video className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#6366F1]">
                  {urgentBooking.status === "Ready to Join" ? "Session Ready to Enter" : "Next Scheduled Session"}
                </span>
                <span className="text-xs text-[#475569] font-mono">• {urgentBooking.bookingRef}</span>
              </div>
              <h3 className="text-base font-bold text-[#0F172A]">
                {SERVICES_CATALOGUE.find((s) => s.id === urgentBooking.serviceId)?.name || "Technical Session"}
              </h3>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
                <span className="flex items-center gap-1 font-semibold text-[#0F172A]">
                  <Clock className="w-3.5 h-3.5 text-[#6366F1]" />
                  {urgentBooking.dateLabel} · {urgentBooking.timeLabel}
                </span>
                <span>•</span>
                <span>Mentor: <strong>{urgentBooking.mentorName}</strong></span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {urgentBooking.joinPermittedByServer ? (
              <button
                type="button"
                onClick={() => onJoinSessionToast(urgentBooking.bookingRef)}
                className="tactile tactile-target px-5 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white font-bold text-xs shadow-lg shadow-[#6366F1]/25 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Video className="w-4 h-4" />
                <span>Enter Session Vault</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/80 border border-[#E2E8F0] text-xs font-semibold text-[#475569]">
                <Lock className="w-3.5 h-3.5 text-[#475569]" />
                <span>Unlocks 10m Prior</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => onNavigate("bookings", urgentBooking.id)}
              className="tactile tactile-target px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] hover:bg-[#F9F9FB] transition-all cursor-pointer"
            >
              Details
            </button>
          </div>
        </MotionCard>
      )}

      {/* 4. Quick KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <MotionCard className="p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span>Readiness Baseline</span>
            <TrendingUp className="w-4 h-4 text-[#10B981]" />
          </div>
          <div className="text-xl font-bold font-mono text-[#0F172A]">
            {typeof readiness.overallScore === "number" ? (
              <AnimatedNumber value={readiness.overallScore} suffix="%" />
            ) : (
              "Baseline"
            )}
          </div>
          <p className="text-[11px] text-[#475569]">
            {readiness.assessedCount >= 3 ? "Calibrated from mentor loops" : "Minimum 3 dimensions required"}
          </p>
        </MotionCard>

        <MotionCard className="p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span>Active Bookings</span>
            <Calendar className="w-4 h-4 text-[#6366F1]" />
          </div>
          <div className="text-xl font-bold font-mono text-[#0F172A]">
            <AnimatedNumber
              value={bookings.filter((b) => b.status === "Ready to Join" || b.status === "Upcoming" || b.status === "Needs Decision").length}
            />
          </div>
          <p className="text-[11px] text-[#475569]">Protected by Nodal Escrow</p>
        </MotionCard>

        <MotionCard className="p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span>Delivered Reports</span>
            <FileCheck2 className="w-4 h-4 text-[#8B5CF6]" />
          </div>
          <div className="text-xl font-bold font-mono text-[#0F172A]">
            <AnimatedNumber value={deliveredReportsCount} />
          </div>
          <p className="text-[11px] text-[#475569]">11-section structured rubrics</p>
        </MotionCard>

        <MotionCard className="p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span>Membership Benefit</span>
            <Sparkles className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="text-xl font-bold text-[#0F172A]">{membership.tier} Tier</div>
          <p className="text-[11px] text-[#475569]">{membership.discountPercent}% off on eligible services</p>
        </MotionCard>
      </div>

      {/* 5. Split Section: Top Priority Readiness Gap & Journey Milestone */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Highest Leverage Gap (AI Recommendation accent) */}
        <MotionCard className="p-6 border-l-4 border-l-[#8B5CF6] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
              <h3 className="font-bold text-sm text-[#0F172A]">Highest Leverage Readiness Gap</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("readiness")}
              className="tactile text-xs font-semibold text-[#6366F1] hover:underline cursor-pointer"
            >
              View All 8 Dimensions →
            </button>
          </div>

          {readiness.highestPriorityGap ? (
            <div className="p-4 rounded-xl bg-[#F9F9FB] border border-[#E2E8F0] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-mono text-[#8B5CF6] uppercase tracking-wider font-semibold">
                    Priority Dimension
                  </span>
                  <h4 className="text-base font-extrabold text-[#0F172A]">
                    {readiness.highestPriorityGap.dimension}
                  </h4>
                </div>
                <StatusBadge
                  label={readiness.highestPriorityGap.status}
                  tone={
                    readiness.highestPriorityGap.status === "Mentor Verified"
                      ? "success"
                      : readiness.highestPriorityGap.status === "Not Assessed"
                      ? "warning"
                      : "primary"
                  }
                  size="sm"
                />
              </div>

              <p className="text-xs text-[#475569] leading-relaxed">
                {readiness.highestPriorityGap.evidenceSummary}
              </p>

              <div className="pt-2 flex items-center justify-between gap-2">
                <span className="text-xs text-[#475569]">
                  Recommended Service:{" "}
                  <strong className="font-mono text-[#0F172A]">{readiness.highestPriorityGap.relatedServiceId}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onStartBooking(readiness.highestPriorityGap.relatedServiceId)}
                  className="tactile tactile-target px-3.5 py-1.5 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Book {readiness.highestPriorityGap.relatedServiceId} Session</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 text-xs text-[#475569] text-center">
              All applicable readiness dimensions are calibrated above threshold.
            </div>
          )}
        </MotionCard>

        {/* Right: Current Journey Milestone */}
        <MotionCard className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#10B981]" />
              <h3 className="font-bold text-sm text-[#0F172A]">Career Milestone Roadmap</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("journey")}
              className="tactile text-xs font-semibold text-[#6366F1] hover:underline cursor-pointer"
            >
              Full Journey Plan →
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#F9F9FB] border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-mono text-[#6366F1] font-bold uppercase tracking-wider">
                  Stage {currentStage.stageNumber} of 4
                </span>
                <h4 className="text-base font-extrabold text-[#0F172A]">{currentStage.title}</h4>
              </div>
              <StatusBadge label={currentStage.status} tone="primary" size="sm" />
            </div>

            <p className="text-xs text-[#475569] leading-relaxed">{currentStage.focusSummary}</p>

            <div className="pt-2 flex items-center justify-between border-t border-[#E2E8F0]">
              <span className="text-xs text-[#475569]">
                Target Dimensions: {(currentStage.targetDimensions || []).join(", ")}
              </span>
              <button
                type="button"
                onClick={() => onNavigate("journey")}
                className="tactile text-xs font-bold text-[#6366F1] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Track Progress</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </MotionCard>
      </div>
    </div>
  );
}
