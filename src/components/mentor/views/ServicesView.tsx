"use client";

import * as React from "react";
import Link from "next/link";
import { StatusBadge } from "../StatusBadge";
import {
  ServiceApproval,
  ServiceAssessmentSummary,
  formatINR,
  getServiceById,
  getToneForStatus,
} from "../types";
import { MVP_SERVICES_LIST, calculateApprovedCommercialSplit } from "@/config";
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Lock,
  ArrowUpRight,
  Layers,
  Award,
  Loader2,
} from "lucide-react";
import { MotionCard } from "@/components/ui/motion";

export interface CustomServiceSummary {
  id: string;
  title: string;
  description: string;
  deliveryMode: string;
  durationMinutes: number;
  approvedPricePaise: number;
  deliverableSummary: string;
  isActive: boolean;
}

interface ServicesViewProps {
  isApplicantMode: boolean;
  pedigreeApproved?: boolean;
  accountStatus?: string;
  hasActiveAvailability?: boolean;
  serviceApprovals: ServiceApproval[];
  serviceAssessments?: ServiceAssessmentSummary[];
  customServices?: CustomServiceSummary[];
  customPricingByCode?: Record<string, number>;
  onToggleServiceSetting: (
    serviceId: string,
    key: "activeForBookings" | "directBookingEnabled" | "smartMatchEnabled",
    nextValue: boolean
  ) => Promise<void> | void;
  onNavigate: (tab: string, recordId?: string) => void;
}

function formatAssessmentStatusLabel(status: string): string {
  switch (status) {
    case "passed":
    case "approved":
      return "Qualified";
    case "human_review":
      return "In Human Review";
    case "appealed":
      return "Appeal Under Review";
    case "failed":
      return "Cooldown Active";
    case "in_progress":
      return "In Progress";
    default:
      return "Not Attempted";
  }
}

export function ServicesView({
  isApplicantMode,
  pedigreeApproved = false,
  accountStatus = "active",
  hasActiveAvailability = false,
  serviceApprovals,
  serviceAssessments = [],
  customServices = [],
  customPricingByCode = {},
  onToggleServiceSetting,
  onNavigate,
}: ServicesViewProps) {
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState(0);

  React.useEffect(() => {
    setNowMs(Date.now());
  }, []);

  const canPublishLive =
    !isApplicantMode &&
    pedigreeApproved &&
    accountStatus === "active" &&
    hasActiveAvailability;

  const publishBlockReason = !pedigreeApproved
    ? "Employer pedigree verification must be approved before toggling live bookings."
    : accountStatus !== "active"
    ? `Account standing is "${accountStatus}". Restore active standing before publishing live.`
    : !hasActiveAvailability
    ? "Add at least one active weekly availability slot before publishing live."
    : null;

  const handleToggle = async (
    serviceId: string,
    key: "activeForBookings" | "directBookingEnabled" | "smartMatchEnabled",
    nextValue: boolean
  ) => {
    const id = `${serviceId}-${key}`;
    setBusyKey(id);
    try {
      await onToggleServiceSetting(serviceId, key, nextValue);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <MotionCard disableSpotlight className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#3828B5]">
                <Layers className="h-3 w-3" />
                {MVP_SERVICES_LIST.length} Active Services (Async + Live 1:1)
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#16834A]">
                80% Mentor Net • 20% Commission
              </span>
            </div>
            <h2 className="mt-2 text-lg font-bold text-[#18181B]">
              Service Capabilities &amp; AI Qualification
            </h2>
            <p className="mt-1 text-sm text-[#73737C] max-w-3xl">
              DreamX supports slot-free Async Roast &amp; Fix (A01–A04) plus Live 1:1 sessions (S02, S05–S10). Pass the AI Service Qualification
              for each service you wish to offer. Mentors receive 80% of the approved list
              price — candidate platform discounts never reduce your payout.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!hasActiveAvailability && (
              <button
                type="button"
                onClick={() => onNavigate("availability")}
                className="tactile rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-[#A7670B] hover:bg-amber-100 transition-colors cursor-pointer"
              >
                Set Availability First →
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate("advancement")}
              className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3.5 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#EEF2FF] hover:border-[#C7D2FE] hover:text-[#3828B5] transition-colors cursor-pointer"
            >
              <Award className="h-3.5 w-3.5 text-[#5145CD]" />
              Level-2 Custom Pricing & Services
            </button>
          </div>
        </div>

        {publishBlockReason && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#A7670B] mt-0.5" />
            <div>
              <span className="font-semibold">Live Publication Gated:</span>{" "}
              {publishBlockReason}
            </div>
          </div>
        )}
      </MotionCard>

      {/* 10 Canonical Service Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {MVP_SERVICES_LIST.map((svc) => {
          const catalogDef = getServiceById(svc.code);
          const approval = serviceApprovals.find((a) => a.serviceId === svc.code);
          const assessment = serviceAssessments.find(
            (a) => a.serviceCode === svc.code
          );

          const effectivePricePaise =
            customPricingByCode[svc.code] || svc.listPricePaise;
          const isCustomPriced = Boolean(customPricingByCode[svc.code]);
          const split = calculateApprovedCommercialSplit(effectivePricePaise);

          const isApproved = approval?.status === "Approved";
          const cooldownRemainingMs =
            nowMs > 0 &&
            assessment?.status === "failed" &&
            assessment.nextEligibleRetakeAt
              ? new Date(assessment.nextEligibleRetakeAt).getTime() - nowMs
              : 0;
          const isCooldownActive = cooldownRemainingMs > 0;
          const cooldownDays = Math.ceil(
            cooldownRemainingMs / (1000 * 60 * 60 * 24)
          );

          return (
            <MotionCard
              key={svc.code}
              disableSpotlight
              className="rounded-2xl bg-white border border-[#E7E7EB] p-5 flex flex-col justify-between hover:border-[#C7D2FE] transition-colors"
            >
              <div>
                {/* Top row: Code + Status */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-[#F7F7F8] border border-[#E7E7EB] px-2 py-0.5 font-mono text-xs font-bold text-[#18181B]">
                      {svc.code}
                    </span>
                    <span className="text-xs font-medium text-[#73737C]">
                      {svc.category} • {svc.durationMinutes === 0 ? "Slot-free Async" : `${svc.durationMinutes} min`} • {svc.format}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {approval ? (
                      <StatusBadge
                        label={approval.status}
                        tone={getToneForStatus(approval.status)}
                      />
                    ) : (
                      <StatusBadge label="Not Applied" tone="neutral" />
                    )}
                  </div>
                </div>

                <h3 className="mt-2.5 text-base font-bold text-[#18181B]">
                  {svc.mvpDisplayTitle}
                </h3>
                <p className="mt-1 text-xs text-[#73737C] leading-relaxed">
                  {svc.shortDescription}
                </p>

                {/* Commercial Strip */}
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] p-3">
                  <div>
                    <div className="text-[11px] text-[#73737C]">
                      {isCustomPriced ? "Approved Custom" : "List Price"}
                    </div>
                    <div className="text-sm font-bold font-mono text-[#18181B] tabular-nums">
                      {formatINR(split.listPricePaise)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#73737C]">
                      Platform Fee (20%)
                    </div>
                    <div className="text-sm font-semibold font-mono text-[#73737C] tabular-nums">
                      -{formatINR(split.platformFeePaise)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-[#16834A]">
                      Mentor Net (80%)
                    </div>
                    <div className="text-sm font-bold font-mono text-[#16834A] tabular-nums">
                      {formatINR(split.mentorNetPaise)}
                    </div>
                  </div>
                </div>

                {/* AI Qualification Telemetry Box */}
                <div className="mt-3 rounded-xl border border-[#E7E7EB] bg-white p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#18181B]">
                      <Sparkles className="h-3.5 w-3.5 text-[#6B38D4]" />
                      <span>AI Qualification Status</span>
                    </div>
                    {assessment ? (
                      <StatusBadge
                        label={formatAssessmentStatusLabel(assessment.status)}
                        tone={getToneForStatus(assessment.status)}
                      />
                    ) : (
                      <StatusBadge label="Required" tone="neutral" />
                    )}
                  </div>

                  {assessment && assessment.weightedScore !== null ? (
                    <div className="mt-2 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="font-bold font-mono tabular-nums text-[#18181B]">
                          Score: {assessment.weightedScore.toFixed(1)} / 100
                        </span>
                        {assessment.challengerScore !== null && (
                          <span className="text-[#73737C]">
                            Challenger {assessment.challengerScore.toFixed(1)}/5 • Coaching{" "}
                            {(assessment.coachingScore ?? 0).toFixed(1)}/5 • Alignment{" "}
                            {(assessment.alignmentScore ?? 0).toFixed(1)}/5
                          </span>
                        )}
                      </div>
                      {assessment.summaryFeedback && (
                        <p className="text-xs text-[#73737C] line-clamp-2">
                          {assessment.summaryFeedback}
                        </p>
                      )}
                      {isCooldownActive && (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#BA1A1A]">
                          <Clock className="h-3.5 w-3.5" />
                          <span>
                            Retake available in {cooldownDays} day
                            {cooldownDays === 1 ? "" : "s"} — or submit a structured appeal.
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs text-[#73737C]">
                      Complete the 3-scenario evaluation for{" "}
                      <span className="font-medium text-[#18181B]">
                        {catalogDef.deliverableName}
                      </span>{" "}
                      to unlock student bookings (&ge; 85 auto-approves).
                    </p>
                  )}

                  {approval?.reviewerNote && (
                    <p className="mt-2 rounded-lg bg-[#F7F7F8] px-2.5 py-1.5 text-[11px] text-[#18181B] border border-[#E7E7EB]">
                      <span className="font-semibold">Reviewer Note:</span>{" "}
                      {approval.reviewerNote}
                    </p>
                  )}
                </div>
              </div>

              {/* Footer Controls: Interview CTA + Live Publication Toggles */}
              <div className="mt-4 pt-4 border-t border-[#E7E7EB] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/mentor/interview/${svc.code}`}
                    className={`tactile inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                      isApproved
                        ? "border border-[#E7E7EB] bg-[#F7F7F8] text-[#18181B] hover:bg-white hover:border-[#C7D2FE]"
                        : isCooldownActive
                        ? "border border-amber-300 bg-amber-50 text-[#A7670B] hover:bg-amber-100"
                        : "bg-[#5145CD] text-white hover:bg-[#3828B5]"
                    }`}
                  >
                    <span>
                      {isApproved
                        ? "View Qualification Record"
                        : isCooldownActive
                        ? "View Feedback / Appeal"
                        : assessment
                        ? "Continue / Retake Qualification"
                        : "Start AI Qualification"}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>

                  <span className="text-[11px] font-mono text-[#73737C]">
                    Deliverable SLA: 48h
                  </span>
                </div>

                {/* Live Availability & Routing Switches */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  {(
                    [
                      {
                        key: "activeForBookings" as const,
                        label: "Live on Profile",
                        value: Boolean(approval?.activeForBookings),
                      },
                      {
                        key: "directBookingEnabled" as const,
                        label: "Direct Booking",
                        value: Boolean(approval?.directBookingEnabled),
                      },
                      {
                        key: "smartMatchEnabled" as const,
                        label: "Smart Match",
                        value: Boolean(approval?.smartMatchEnabled),
                      },
                    ] as const
                  ).map((toggle) => {
                    const toggleBusy = busyKey === `${svc.code}-${toggle.key}`;
                    const disabled =
                      !isApproved ||
                      toggleBusy ||
                      (toggle.key === "activeForBookings" &&
                        !toggle.value &&
                        !canPublishLive);

                    return (
                      <button
                        key={toggle.key}
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          handleToggle(svc.code, toggle.key, !toggle.value)
                        }
                        title={
                          !isApproved
                            ? "Requires Approved qualification status"
                            : toggle.key === "activeForBookings" &&
                              !toggle.value &&
                              publishBlockReason
                            ? publishBlockReason
                            : undefined
                        }
                        className={`tactile flex items-center justify-between rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          toggle.value && isApproved
                            ? "border-emerald-200 bg-emerald-50/70 text-[#16834A]"
                            : "border-[#E7E7EB] bg-[#F7F7F8] text-[#73737C]"
                        } ${disabled ? "opacity-55 cursor-not-allowed" : "hover:border-[#C7D2FE]"}`}
                      >
                        <span className="truncate">{toggle.label}</span>
                        {toggleBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                        ) : !isApproved ? (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#73737C]" />
                        ) : toggle.value ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16834A]" />
                        ) : (
                          <span className="h-2.5 w-2.5 rounded-full bg-zinc-300 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </MotionCard>
          );
        })}
      </div>

      {/* Level-2 Approved Custom Services */}
      {customServices.length > 0 && (
        <MotionCard disableSpotlight className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#18181B]">
                Approved Level-2 Custom Services
              </h3>
              <p className="text-xs text-[#73737C]">
                Bespoke sessions approved through the Mentor Advancement program (80% net yield applies).
              </p>
            </div>
            <StatusBadge label="Level-2 Unlocked" tone="primary" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customServices.map((cs) => {
              const split = calculateApprovedCommercialSplit(cs.approvedPricePaise);
              return (
                <div
                  key={cs.id}
                  className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#18181B]">{cs.title}</h4>
                    <StatusBadge
                      label={cs.isActive ? "Active" : "Paused"}
                      tone={cs.isActive ? "success" : "neutral"}
                    />
                  </div>
                  <p className="text-xs text-[#73737C]">{cs.description}</p>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                    <span className="font-medium text-[#18181B]">
                      {cs.durationMinutes}m • {cs.deliveryMode}
                    </span>
                    <span className="font-bold font-mono tabular-nums text-[#18181B]">
                      List: {formatINR(split.listPricePaise)}
                    </span>
                    <span className="font-bold font-mono tabular-nums text-[#16834A]">
                      Net (80%): {formatINR(split.mentorNetPaise)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </MotionCard>
      )}
    </div>
  );
}
