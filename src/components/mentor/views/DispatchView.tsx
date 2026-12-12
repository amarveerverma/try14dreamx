"use client";

import * as React from "react";
import {
  Zap,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  User,
  ShieldCheck,
  Calendar,
  Lock,
} from "lucide-react";
import { DispatchOffer, getServiceById, formatINR } from "../types";
import { StatusBadge } from "../StatusBadge";
import { MotionCard, MotionTabs } from "@/components/ui/motion";

interface DispatchViewProps {
  isApplicantMode: boolean;
  offers: DispatchOffer[];
  highlightedOfferId?: string;
  onClaimOffer: (offerId: string, chosenWindowLabel: string) => Promise<"accepted" | "already_claimed">;
  onDeclineOffer: (offerId: string) => void;
  onNavigate: (route: string) => void;
}

export function DispatchView({
  isApplicantMode,
  offers,
  highlightedOfferId,
  onClaimOffer,
  onDeclineOffer,
  onNavigate,
}: DispatchViewProps) {
  const [selectedWindowMap, setSelectedWindowMap] = React.useState<Record<string, string>>({});
  const [claimingOfferId, setClaimingOfferId] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState<"pending" | "resolved">("pending");

  const pendingOffers = offers.filter((o) => o.status === "Pending");
  const resolvedOffers = offers.filter((o) => o.status !== "Pending");

  const handleClaim = async (offer: DispatchOffer) => {
    const chosenWindow =
      selectedWindowMap[offer.id] ||
      offer.preferredWindows[0]?.id ||
      offer.preferredWindows[0]?.label ||
      "Next Available IST Slot";
    setClaimingOfferId(offer.id);
    await onClaimOffer(offer.id, chosenWindow);
    setClaimingOfferId(null);
  };

  return (
    <div className="space-y-6">
      {/* 1. Top Header Banner */}
      <MotionCard className="rounded-2xl border border-[#E7E7EB] bg-white p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#3828B5] bg-[#EEF2FF] px-2 py-0.5 rounded-md border border-[#C7D2FE]">
                PRD §10.1–§10.4
              </span>
              <span className="text-xs text-[#73737C] font-semibold">Deterministic Smart Match Engine</span>
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
              Smart Match Dispatch Offers
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#73737C] max-w-3xl leading-relaxed">
              Algorithmic dispatch offers matching your approved services, domain expertise, and weekly IST calendar. First-to-claim atomic locks prevent concurrent race conditions.
            </p>
          </div>

          <MotionTabs
            layoutId="mentor-dispatch-tabs"
            size="sm"
            value={activeTab}
            onChange={(tab) => setActiveTab(tab)}
            items={[
              { id: "pending" as const, label: `Pending Offers (${pendingOffers.length})` },
              { id: "resolved" as const, label: `Resolved History (${resolvedOffers.length})` },
            ]}
          />
        </div>

        {/* Dispatch SLA Rule Banner */}
        <div className="mt-4 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/60 p-3.5 flex items-start gap-3 text-xs text-[#73737C]">
          <Clock className="w-4 h-4 text-[#5145CD] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold text-[#18181B]">Confirmed Dispatch Timing:</span>
            <p className="text-[#73737C]">
              Wave 1 dispatches exclusively to top-tier qualified mentors for the first 30 minutes. Wave 2 opens wider eligibility. At 120 minutes without claim, the candidate chooses an open slot or 100% full refund.
            </p>
          </div>
        </div>
      </MotionCard>

      {/* 2. Offers List */}
      {activeTab === "pending" ? (
        pendingOffers.length === 0 ? (
          <MotionCard className="rounded-2xl border border-[#E7E7EB] bg-white p-12 text-center space-y-3 shadow-2xs">
            <div className="w-12 h-12 rounded-2xl bg-[#F7F7F8] border border-[#E7E7EB] text-[#73737C] flex items-center justify-center mx-auto">
              <Zap className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#18181B]">No pending dispatch offers right now</h2>
            <p className="text-xs text-[#73737C] max-w-sm mx-auto leading-relaxed">
              Expand your recurring weekly IST windows in the Availability tab to become eligible for more Smart Match student requests.
            </p>
            <button
              type="button"
              onClick={() => onNavigate("availability")}
              className="tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#18181B] text-white text-xs font-bold hover:bg-zinc-800 cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              <span>Review IST Availability</span>
            </button>
          </MotionCard>
        ) : (
          <div className="space-y-4">
            {pendingOffers.map((offer) => {
              const service = getServiceById(offer.serviceId);
              const isClaiming = claimingOfferId === offer.id;
              const isContended = offer.simulateContendedClaim;

              return (
                <article
                  key={offer.id}
                  className={`rounded-2xl border bg-white p-5 sm:p-6 shadow-2xs transition-all space-y-4 ${
                    highlightedOfferId === offer.id
                      ? "border-[#5145CD] ring-2 ring-[#5145CD]/15"
                      : "border-[#E7E7EB]"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E7E7EB]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#3828B5] bg-[#EEF2FF] px-2 py-0.5 rounded-md border border-[#C7D2FE]">
                        {offer.requestCode}
                      </span>
                      <h2 className="text-base font-bold text-[#18181B]">{service.name}</h2>
                      <span className="text-xs text-[#73737C] font-mono tabular-nums font-semibold">
                        {service.durationMinutes} min · {formatINR(service.listPricePaise)}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          offer.wave === "Wave 1"
                            ? "bg-[#F5F3FF] text-[#6B38D4] border border-[#DDD6FE]"
                            : "bg-amber-50 text-[#A7670B] border border-amber-200"
                        }`}
                      >
                        {offer.wave} ({offer.expiresInMinutes}m window left)
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      {offer.offeredAmountPaise ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#16834A]">
                          {offer.pricingMode === "custom_offer" ? "Custom Offer" : "Escrow"}:{" "}
                          {formatINR(offer.offeredAmountPaise)} · Your 80%:{" "}
                          {formatINR(Math.round(offer.offeredAmountPaise * 0.8))}
                        </span>
                      ) : null}
                      <span className="text-[#73737C]">Elapsed: {offer.minutesSinceRequest}m</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Left: Student & Match Context */}
                    <div className="lg:col-span-7 space-y-3 text-xs">
                      <div>
                        <span className="font-bold text-[#18181B] block mb-1">
                          {offer.pricingMode === "custom_offer"
                            ? "Specific Issue Student Is Facing:"
                            : "Student Goal Summary:"}
                        </span>
                        <p className="text-[#18181B] bg-[#F7F7F8] rounded-xl p-3 border border-[#E7E7EB] leading-relaxed">
                          &ldquo;{offer.issueSummary || offer.goalSummary}&rdquo;
                        </p>
                      </div>

                      {offer.catalogPricePaise && offer.offeredAmountPaise ? (
                        <div className="text-[11px] text-[#73737C]">
                          Catalog Price:{" "}
                          <strong className="font-mono text-[#18181B]">
                            {formatINR(offer.catalogPricePaise)}
                          </strong>{" "}
                          · Student Escrow Verified (100% Funded)
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-4 text-[#73737C]">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-[#73737C]" />
                          <span>Candidate: <strong className="text-[#18181B]">{offer.studentAlias}</strong> ({offer.studentSegment})</span>
                        </div>
                        <div>
                          <span>Domain: <strong className="text-[#18181B]">{offer.targetDomain}</strong></span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="font-bold text-[#18181B] block">Why this request matched you:</span>
                        <ul className="space-y-1 text-[#73737C] pl-4 list-disc">
                          {offer.matchReasons.map((reason, idx) => (
                            <li key={idx}>{reason}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Right: Slot Selection & Claim Action */}
                    <div className="lg:col-span-5 space-y-3 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#18181B] block">
                            Student Preferred IST Windows ({offer.preferredWindows.length}):
                          </span>
                          {offer.preferredWindows.some((w) => w.isSameDay) && (
                            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#16834A]">
                              Same-Day Today Option
                            </span>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          {offer.preferredWindows.map((win) => {
                            const selectedId =
                              selectedWindowMap[offer.id] || offer.preferredWindows[0]?.id;
                            const isSelected = selectedId === win.id;

                            return (
                              <button
                                key={win.id}
                                type="button"
                                onClick={() =>
                                  setSelectedWindowMap((prev) => ({ ...prev, [offer.id]: win.id }))
                                }
                                className={`tactile w-full text-left px-3 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between cursor-pointer ${
                                  isSelected
                                    ? "bg-[#EEF2FF] border-[#5145CD] text-[#3828B5] shadow-2xs"
                                    : "bg-[#F7F7F8] border-[#E7E7EB] text-[#18181B] hover:bg-white hover:border-[#C7D2FE]"
                                }`}
                              >
                                <span className="flex items-center gap-2 font-mono tabular-nums">
                                  <span>{win.label}</span>
                                  {win.isSameDay && (
                                    <span className="rounded bg-[#EEF2FF] border border-[#C7D2FE] px-1.5 py-0.5 font-sans text-[10px] font-bold text-[#3828B5]">
                                      Today
                                    </span>
                                  )}
                                </span>
                                {isSelected && <CheckCircle2 className="w-4 h-4 text-[#5145CD]" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Claim / Decline Actions */}
                      <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
                        <button
                          type="button"
                          disabled={isApplicantMode || isClaiming}
                          onClick={() => handleClaim(offer)}
                          className="tactile tactile-target w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-[#5145CD] hover:bg-[#3828B5] disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs shadow-[#5145CD]/25 flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            {isClaiming
                              ? "Claiming Slot Atomically..."
                              : offer.offeredAmountPaise
                              ? `Confirm & Claim (${formatINR(Math.round(offer.offeredAmountPaise * 0.8))})`
                              : "Confirm & Claim Slot"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeclineOffer(offer.id)}
                          className="tactile tactile-target w-full sm:w-auto py-2.5 px-4 rounded-xl bg-white border border-[#E7E7EB] hover:bg-[#F7F7F8] text-[#73737C] hover:text-[#18181B] text-xs font-bold transition-all cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>

                      {isApplicantMode && (
                        <p className="text-[11px] font-semibold text-[#A7670B] text-center">
                          Applicant mode: paid claim locked until accreditation is completed.
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* Resolved History Tab */
        <div className="space-y-3">
          {resolvedOffers.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#73737C] bg-white rounded-2xl border border-[#E7E7EB]">
              No resolved dispatch history yet.
            </div>
          ) : (
            resolvedOffers.map((offer) => {
              const service = getServiceById(offer.serviceId);
              return (
                <div
                  key={offer.id}
                  className="rounded-2xl border border-[#E7E7EB] bg-white p-4 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#18181B]">{offer.requestCode}</span>
                      <span className="font-semibold text-[#18181B]">{service.name}</span>
                      <StatusBadge
                        label={offer.status}
                        tone={
                          offer.status === "Accepted"
                            ? "success"
                            : offer.status === "Already Claimed"
                            ? "warning"
                            : "neutral"
                        }
                        size="sm"
                      />
                    </div>
                    <p className="text-[#73737C]">Candidate: {offer.studentAlias}</p>
                  </div>

                  <span className="text-[11px] font-mono text-[#73737C]">
                    {offer.status === "Accepted" ? "Converted to Confirmed Booking" : "Offer Closed"}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
