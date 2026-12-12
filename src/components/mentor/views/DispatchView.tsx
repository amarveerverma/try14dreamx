"use client";

import * as React from "react";
import {
  Zap,
  CheckCircle2,
  User,
  Calendar,
  Lock,
  Sparkles,
} from "lucide-react";
import { DispatchOffer, getServiceById, formatINR } from "../types";
import { StatusBadge } from "../StatusBadge";
import { MotionTabs } from "@/components/ui/motion";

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
    <div className="space-y-5">
      {/* 1. Top Header Banner (Stitch 05_smart_match) */}
      <div className="rounded-2xl border border-[#E7E7EB] bg-white p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-bold text-[#3828B5] bg-[#F7F7F8] px-2.5 py-0.5 rounded-md border border-[#E7E7EB]">
                PRD §10.1–§10.4
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#3828B5]">
                <Sparkles className="h-3 w-3 text-[#6B38D4]" />
                Deterministic Smart Match Engine
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
              Smart Match Dispatch Offers
            </h1>
            <p className="text-xs sm:text-sm text-[#73737C] max-w-2xl leading-relaxed">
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
      </div>

      {/* 2. Offers List */}
      {activeTab === "pending" ? (
        pendingOffers.length === 0 ? (
          <div className="rounded-2xl border border-[#E7E7EB] bg-white p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#F7F7F8] border border-[#E7E7EB] text-[#73737C] flex items-center justify-center mx-auto">
              <Zap className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#18181B]">
              No pending dispatch offers right now
            </h2>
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
          </div>
        ) : (
          <div className="space-y-4">
            {pendingOffers.map((offer) => {
              const service = getServiceById(offer.serviceId);
              const isClaiming = claimingOfferId === offer.id;

              return (
                <article
                  key={offer.id}
                  className={`rounded-2xl border bg-white p-5 sm:p-6 space-y-4 ${
                    highlightedOfferId === offer.id
                      ? "border-[#5145CD] ring-2 ring-[#5145CD]/15"
                      : "border-[#E7E7EB]"
                  }`}
                >
                  {/* Top Pill Strip */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#E7E7EB]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#18181B] bg-[#F7F7F8] px-2.5 py-1 rounded-md border border-[#E7E7EB]">
                        {offer.requestCode}
                      </span>
                      <span className="text-xs font-bold text-[#3828B5] bg-[#EEF2FF] px-2.5 py-1 rounded-full border border-[#C7D2FE]">
                        {service.name} ({offer.serviceId})
                      </span>
                      <span className="text-xs font-mono font-semibold text-[#73737C] bg-[#F7F7F8] px-2.5 py-1 rounded-full border border-[#E7E7EB] tabular-nums">
                        {service.durationMinutes} min · {formatINR(service.listPricePaise)}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          offer.wave === "Wave 1"
                            ? "bg-[#F5F3FF] text-[#6B38D4] border border-[#DDD6FE]"
                            : "bg-rose-50 text-[#BA1A1A] border border-rose-200"
                        }`}
                      >
                        {offer.wave} ({offer.expiresInMinutes}m window left)
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      {offer.offeredAmountPaise ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-[#16834A]">
                          {offer.pricingMode === "custom_offer" ? "Custom" : "Escrow"}:{" "}
                          {formatINR(offer.offeredAmountPaise)} · Your 80%:{" "}
                          {formatINR(Math.round(offer.offeredAmountPaise * 0.8))}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* 12-Col Body */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    {/* Left 7 Cols: Goal Well + Context */}
                    <div className="lg:col-span-7 space-y-3 text-xs flex flex-col justify-between">
                      <div className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4 space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
                          {offer.pricingMode === "custom_offer"
                            ? "Specific Issue Student Is Facing"
                            : "Student Goal Summary"}
                        </div>
                        <p className="text-xs text-[#18181B] leading-relaxed">
                          &ldquo;{offer.issueSummary || offer.goalSummary}&rdquo;
                        </p>
                      </div>

                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-3 text-[#73737C]">
                          <div className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-[#73737C]" />
                            <span>
                              Candidate:{" "}
                              <strong className="text-[#18181B]">{offer.studentAlias}</strong> (
                              {offer.studentSegment})
                            </span>
                          </div>
                          <span>•</span>
                          <span>
                            Domain: <strong className="text-[#18181B]">{offer.targetDomain}</strong>
                          </span>
                          <span>•</span>
                          <span className="font-mono text-[11px]">
                            Elapsed: {offer.minutesSinceRequest}m
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {offer.matchReasons.map((reason, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center rounded-md bg-[#EEF2FF] border border-[#C7D2FE] px-2 py-0.5 text-[11px] font-semibold text-[#3828B5]"
                            >
                              {reason}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Right 5 Cols: Preferred IST Windows + Claim/Decline */}
                    <div className="lg:col-span-5 space-y-3 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#18181B]">
                            Student Preferred IST Windows ({offer.preferredWindows.length})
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
                                className={`tactile w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between cursor-pointer ${
                                  isSelected
                                    ? "bg-white border-2 border-[#5145CD] text-[#18181B]"
                                    : "bg-[#F7F7F8] border-[#E7E7EB] text-[#73737C] hover:bg-white hover:border-[#C7D2FE]"
                                }`}
                              >
                                <span className="flex items-center gap-2 font-mono tabular-nums">
                                  <CheckCircle2
                                    className={`w-4 h-4 shrink-0 ${
                                      isSelected ? "text-[#5145CD]" : "text-zinc-300"
                                    }`}
                                  />
                                  <span>{win.label}</span>
                                </span>
                                {win.isSameDay && (
                                  <span className="rounded bg-[#EEF2FF] border border-[#C7D2FE] px-1.5 py-0.5 font-sans text-[10px] font-bold text-[#3828B5]">
                                    Today
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-1 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onDeclineOffer(offer.id)}
                          className="tactile py-2.5 px-4 rounded-xl bg-white border border-[#E7E7EB] hover:bg-[#F7F7F8] text-[#73737C] hover:text-[#18181B] text-xs font-bold cursor-pointer"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          disabled={isApplicantMode || isClaiming}
                          onClick={() => handleClaim(offer)}
                          className="tactile flex-1 sm:flex-none py-2.5 px-5 rounded-xl bg-[#5145CD] hover:bg-[#3828B5] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            {isClaiming
                              ? "Claiming..."
                              : offer.offeredAmountPaise
                              ? `Confirm & Claim (${formatINR(Math.round(offer.offeredAmountPaise * 0.8))})`
                              : "Confirm & Claim Slot"}
                          </span>
                        </button>
                      </div>

                      {isApplicantMode && (
                        <p className="text-[11px] font-semibold text-[#A7670B] text-right">
                          Applicant mode: paid claim locked until accreditation completes.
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
