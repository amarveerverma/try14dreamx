"use client";

import * as React from "react";
import {
  Calendar,
  Zap,
  FileCheck,
  TrendingUp,
  ArrowRight,
  ShieldAlert,
  Clock,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  MentorProfileData,
  TrustPillar,
  ServiceApproval,
  DispatchOffer,
  MentorBooking,
  SessionReport,
  FinancialLedgerRecord,
  formatINR,
  getServiceById,
} from "../types";
import { StatusBadge } from "../StatusBadge";
import { MotionCard, AnimatedNumber } from "@/components/ui/motion";

interface OverviewViewProps {
  profile: MentorProfileData;
  isApplicantMode: boolean;
  trustPillars: TrustPillar[];
  serviceApprovals: ServiceApproval[];
  dispatchOffers: DispatchOffer[];
  bookings: MentorBooking[];
  reports: SessionReport[];
  ledger: FinancialLedgerRecord[];
  onNavigate: (route: string, recordId?: string) => void;
}

export function OverviewView({
  profile,
  isApplicantMode,
  serviceApprovals,
  dispatchOffers,
  bookings,
  reports,
  ledger,
  onNavigate,
}: OverviewViewProps) {
  // 1. Pending offers count
  const pendingOffers = dispatchOffers.filter((o) => o.status === "Pending");

  // 2. Upcoming confirmed/ready sessions
  const upcomingBookings = bookings.filter(
    (b) => b.status === "Ready to Join" || b.status === "Confirmed"
  );

  // 3. Urgent session ready to join
  const urgentBooking = bookings.find((b) => b.status === "Ready to Join");

  // 4. Reports pending or revision requested
  const dueReports = reports.filter(
    (r) =>
      r.status === "Report pending" ||
      r.status === "Report delayed" ||
      r.status === "Revision requested"
  );

  // 5. Total verified earnings basis in INR
  const totalVerifiedPaise = ledger
    .filter((l) => l.verificationStatus === "Provider Webhook Verified")
    .reduce((acc, l) => acc + l.mentorCalculationBasisPaise, 0);

  // Approved services count
  const approvedServicesCount = serviceApprovals.filter(
    (s) => s.status === "Approved"
  ).length;

  return (
    <div className="space-y-6">
      {/* Top Welcome Card */}
      <MotionCard className="rounded-2xl border border-[#E7E7EB] bg-white p-6 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
                Good evening, {profile.displayName}
              </h1>
              {isApplicantMode ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  Applicant Mode (Paid Locked)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#16834A] text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#16834A]" />
                  {profile.employmentType === "alumni"
                    ? `✓ Ex-${profile.pastEmployer || "Google"} Mentor`
                    : `✓ Verified at ${profile.verifiedCompany || "Tier-1 Tech"}`}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] text-[#3828B5] text-xs font-semibold">
                80% Mentor / 20% Platform Split
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#73737C] max-w-2xl leading-relaxed">
              {profile.headline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("availability")}
              className="tactile tactile-target inline-flex items-center gap-1.5 rounded-xl border border-[#E7E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#F7F7F8] transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-[#73737C]" />
              <span>Manage IST Availability</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("dispatch")}
              className="tactile tactile-target inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3828B5] transition-colors shadow-xs shadow-[#5145CD]/20 cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              <span>Dispatch Queue ({pendingOffers.length})</span>
            </button>
          </div>
        </div>

        {/* Applicant Warning Notice */}
        {isApplicantMode && (
          <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold">Mentor Applicant Mode Active (PRD §21.1)</span>
              <p className="text-amber-900">
                Paid booking claims and nodal escrow dispatches are locked until your identity, employment credentials, and service rubric qualifications are fully approved.
              </p>
            </div>
          </div>
        )}
      </MotionCard>

      {/* Immediate Session Attention Banner */}
      {urgentBooking && (
        <MotionCard className="rounded-2xl border border-[#E7E7EB] border-l-4 border-l-[#5145CD] bg-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-[#5145CD] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5145CD]">
                  Immediate Session Attention
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#16834A] font-bold text-[10px]">
                  ● Server Join Authorized
                </span>
              </div>
              <h2 className="text-base font-bold text-[#18181B] mt-0.5">
                {urgentBooking.studentName} is in the session room for {getServiceById(urgentBooking.serviceId).name}
              </h2>
              <p className="text-xs text-[#73737C] mt-0.5">
                Scheduled for {urgentBooking.scheduledDate} · {urgentBooking.scheduledTime}. Candidate uploaded artifacts are unlocked.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("sessions", urgentBooking.id)}
            className="tactile tactile-target inline-flex items-center justify-center gap-2 rounded-xl bg-[#5145CD] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#3828B5] transition-all shadow-xs shadow-[#5145CD]/25 shrink-0 cursor-pointer"
          >
            <span>Open Session Console</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </MotionCard>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Pending Dispatch */}
        <MotionCard
          onClick={() => onNavigate("dispatch")}
          className="rounded-2xl border border-[#E7E7EB] bg-white p-5 hover:border-[#C7D2FE] cursor-pointer space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#73737C] uppercase tracking-wider">
              Pending Offers
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#5145CD]">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] px-3.5 py-2.5">
            <div className="text-2xl font-black font-mono tabular-nums text-[#18181B] tracking-tight">
              <AnimatedNumber value={pendingOffers.length} />
            </div>
            <p className="text-xs text-[#73737C] mt-1 flex items-center gap-1">
              <span className="font-semibold text-[#5145CD]">
                {pendingOffers.filter((o) => o.wave === "Wave 1").length} in Wave 1
              </span>
              <span>· Atomic claim</span>
            </p>
          </div>
        </MotionCard>

        {/* Card 2: Upcoming Sessions */}
        <MotionCard
          onClick={() => onNavigate("bookings")}
          className="rounded-2xl border border-[#E7E7EB] bg-white p-5 hover:border-[#C7D2FE] cursor-pointer space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#73737C] uppercase tracking-wider">
              Upcoming Sessions
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#16834A]">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] px-3.5 py-2.5">
            <div className="text-2xl font-black font-mono tabular-nums text-[#18181B] tracking-tight">
              <AnimatedNumber value={upcomingBookings.length} />
            </div>
            <p className="text-xs text-[#73737C] mt-1">
              Next: {upcomingBookings[0]?.scheduledDate || "None scheduled"}
            </p>
          </div>
        </MotionCard>

        {/* Card 3: Reports Due */}
        <MotionCard
          onClick={() => onNavigate("reports")}
          className="rounded-2xl border border-[#E7E7EB] bg-white p-5 hover:border-[#C7D2FE] cursor-pointer space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#73737C] uppercase tracking-wider">
              Reports Due (48h SLA)
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-[#A7670B]">
              <FileCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] px-3.5 py-2.5">
            <div className="text-2xl font-black font-mono tabular-nums text-[#18181B] tracking-tight">
              <AnimatedNumber value={dueReports.length} />
            </div>
            <p className="text-xs text-[#73737C] mt-1">
              {dueReports.length > 0 ? (
                <span className="font-semibold text-[#A7670B]">Action needed within SLA</span>
              ) : (
                <span className="text-[#16834A] font-semibold">100% SLA compliant</span>
              )}
            </p>
          </div>
        </MotionCard>

        {/* Card 4: Verified Gross Basis */}
        <MotionCard
          onClick={() => onNavigate("earnings")}
          className="rounded-2xl border border-[#E7E7EB] bg-white p-5 hover:border-[#C7D2FE] cursor-pointer space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#73737C] uppercase tracking-wider">
              Verified Gross Basis
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] flex items-center justify-center text-[#6B38D4]">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] px-3.5 py-2.5">
            <div className="text-2xl font-black font-mono tabular-nums text-[#18181B] tracking-tight">
              <AnimatedNumber
                value={Math.round(totalVerifiedPaise / 100)}
                prefix="₹"
                indianFormat
              />
            </div>
            <p className="text-xs text-[#73737C] mt-1">
              Unreduced by student discounts (PRD §7.3)
            </p>
          </div>
        </MotionCard>
      </div>

      {/* Split Section: Bookings & Dispatch */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Upcoming Sessions */}
        <div className="rounded-2xl border border-[#E7E7EB] bg-white p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E7E7EB]">
            <div>
              <h2 className="text-base font-bold text-[#18181B]">Upcoming Confirmed Sessions</h2>
              <p className="text-xs text-[#73737C]">Confirmed bookings with verified payment state (IST)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("bookings")}
              className="text-xs font-bold text-[#5145CD] hover:text-[#3828B5] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {upcomingBookings.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#73737C] bg-[#F7F7F8] border border-[#E7E7EB] rounded-xl">
                No upcoming sessions scheduled right now.
              </div>
            ) : (
              upcomingBookings.slice(0, 3).map((b) => {
                const service = getServiceById(b.serviceId);
                return (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] hover:bg-white transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#3828B5] bg-[#EEF2FF] px-2 py-0.5 rounded border border-[#C7D2FE]">
                          {service.id}
                        </span>
                        <span className="text-xs font-bold text-[#18181B]">{b.studentName}</span>
                        <StatusBadge label={b.status} tone="info" size="sm" />
                      </div>
                      <p className="text-xs text-[#73737C]">
                        {service.name} · {b.durationMinutes} min
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#73737C]">
                        {b.scheduledDate} · {b.scheduledTime}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate("sessions", b.id)}
                      className="tactile px-3.5 py-2 rounded-xl bg-white border border-[#E7E7EB] text-xs font-semibold text-[#18181B] hover:bg-[#EEF2FF] hover:border-[#C7D2FE] hover:text-[#3828B5] transition-colors shrink-0 self-start sm:self-center cursor-pointer"
                    >
                      Prep Console →
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Smart Match Dispatch Queue */}
        <div className="rounded-2xl border border-[#E7E7EB] bg-white p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E7E7EB]">
            <div>
              <h2 className="text-base font-bold text-[#18181B]">Smart Match Dispatch Queue</h2>
              <p className="text-xs text-[#73737C]">Deterministic match offers for your approved services</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("dispatch")}
              className="text-xs font-bold text-[#5145CD] hover:text-[#3828B5] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Open Queue ({pendingOffers.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {pendingOffers.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#73737C] bg-[#F7F7F8] border border-[#E7E7EB] rounded-xl">
                No pending Smart Match offers at this moment.
              </div>
            ) : (
              pendingOffers.slice(0, 3).map((o) => {
                const service = getServiceById(o.serviceId);
                return (
                  <div
                    key={o.id}
                    className="p-4 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] hover:bg-white transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#6B38D4] bg-[#F5F3FF] px-2 py-0.5 rounded border border-[#DDD6FE]">
                          {o.requestCode}
                        </span>
                        <span className="text-xs font-bold text-[#18181B]">{service.name}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EEF2FF] text-[#3828B5] border border-[#C7D2FE]">
                          {o.wave} ({o.expiresInMinutes}m left)
                        </span>
                      </div>
                      <p className="text-xs text-[#73737C] line-clamp-1">{o.goalSummary}</p>
                      <p className="text-[11px] text-[#73737C]">
                        Candidate: {o.studentAlias} ({o.studentSegment})
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate("dispatch", o.id)}
                      className="tactile px-3.5 py-2 rounded-xl bg-[#5145CD] text-white text-xs font-semibold hover:bg-[#3828B5] transition-colors shrink-0 self-start sm:self-center cursor-pointer"
                    >
                      Review Offer →
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
