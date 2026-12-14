"use client";

import * as React from "react";
import {
  Compass,
  Layers,
  Info,
  Clock,
  ShieldCheck,
  CheckCircle2,
  Plus,
  Trash2,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import {
  ReadinessDimension,
  SEED_DISCOVER_PATHS,
  DiscoverPath,
} from "../types";
import { StatusBadge } from "@/components/mentor/StatusBadge";
import { SERVICES_CATALOGUE, formatINR } from "@/components/mentor/types";
import { MotionCard } from "@/components/ui/motion";

interface StudentDiscoverViewProps {
  membershipTier: "Free" | "Pro" | "Elite";
  dimensions: ReadinessDimension[];
  bundleServiceIds: string[];
  onStartBooking: (serviceId: string) => void;
  onToggleBundleService: (serviceId: string) => void;
  onNavigate: (tab: string, recordId?: string) => void;
}

export function StudentDiscoverView({
  membershipTier,
  dimensions,
  bundleServiceIds,
  onStartBooking,
  onToggleBundleService,
  onNavigate,
}: StudentDiscoverViewProps) {
  const [selectedPathId, setSelectedPathId] = React.useState<string>("technical-interviews");
  const currentPath =
    SEED_DISCOVER_PATHS.find((p) => p.id === selectedPathId) || SEED_DISCOVER_PATHS[0];

  const [selectedChoiceId, setSelectedChoiceId] = React.useState<string>(
    currentPath.followUpChoices[0].id
  );

  const handlePathChange = (pathId: string) => {
    setSelectedPathId(pathId);
    const path = SEED_DISCOVER_PATHS.find((p) => p.id === pathId) || SEED_DISCOVER_PATHS[0];
    setSelectedChoiceId(path.followUpChoices[0].id);
  };

  const currentChoice =
    currentPath.followUpChoices.find((c) => c.id === selectedChoiceId) ||
    currentPath.followUpChoices[0];

  // Helper for pricing with membership tier discount (protected below ₹499)
  const getPayablePaise = (listPaise: number) => {
    const discountPercent =
      listPaise >= 49900
        ? membershipTier === "Elite"
          ? 10
          : membershipTier === "Pro"
          ? 5
          : 0
        : 0;
    const discountPaise = Math.round((listPaise * discountPercent) / 100);
    return {
      payablePaise: listPaise - discountPaise,
      discountPaise,
      discountPercent,
    };
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* 1. Header Banner */}
      <MotionCard className="p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] border border-[#E6E4FE] px-3 py-1 text-xs font-semibold text-[#4F46E5]">
              <Compass className="w-3.5 h-3.5" />
              Goal-First Career Discovery
            </span>
            <h1 className="mt-2 text-2xl font-bold text-[#0F172A] tracking-tight">
              What are you trying to improve right now?
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#475569] max-w-3xl leading-relaxed">
              Start with your immediate career goal rather than memorizing ten service names. DreamX maps your goal and readiness coverage to eligible calibrated mentors using deterministic rules.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("services", "bundle")}
            className="tactile tactile-target shrink-0 inline-flex items-center gap-2 rounded-xl border border-[#E6E4FE] bg-[#EEF2FF] hover:bg-[#E6E4FE]/70 px-4 py-2.5 text-xs font-bold text-[#4F46E5] transition-all cursor-pointer shadow-xs"
          >
            <Layers className="w-4 h-4" />
            <span>Custom 3-Service Bundle ({bundleServiceIds.length}/3)</span>
          </button>
        </div>

        {/* Path Selector Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
          {SEED_DISCOVER_PATHS.map((p) => {
            const isSelected = p.id === selectedPathId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePathChange(p.id)}
                className={`tactile text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  isSelected
                    ? "border-[#6366F1] bg-[#EEF2FF]/75 ring-2 ring-[#6366F1]/20 shadow-xs"
                    : "border-[#E2E8F0] bg-[#F9F9FB] hover:bg-white hover:border-[#6366F1]/40"
                }`}
              >
                <p className="text-xs sm:text-sm font-bold text-[#0F172A]">{p.label}</p>
                <p className="mt-1 text-[11px] text-[#475569] leading-snug line-clamp-2">
                  {p.description}
                </p>
              </button>
            );
          })}
        </div>
      </MotionCard>

      {/* 2. Interactive Follow-up Section */}
      <MotionCard className="p-6 space-y-5">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">
            Follow-up context: <span className="font-normal text-[#475569]">{currentPath.followUpQuestion}</span>
          </h2>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {currentPath.followUpChoices.map((choice) => {
              const isSelected = choice.id === currentChoice.id;
              return (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => setSelectedChoiceId(choice.id)}
                  className={`tactile tactile-target rounded-xl border px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#6366F1] border-[#6366F1] text-white shadow-sm shadow-[#6366F1]/25"
                      : "bg-white border-[#E2E8F0] text-[#475569] hover:bg-[#F9F9FB] hover:text-[#0F172A]"
                  }`}
                >
                  {choice.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rule Explanation Banner (AI Recommendation Accent) */}
        <div className="rounded-xl border border-[#E2E8F0] border-l-4 border-l-[#8B5CF6] bg-[#F5F3FF]/60 px-4 py-3 flex items-start gap-2.5 text-xs text-[#475569]">
          <Sparkles className="w-4 h-4 text-[#8B5CF6] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-[#0F172A]">Deterministic Recommendation Rule:</strong>{" "}
            {currentChoice.ruleExplanation} (Calibrated PRD V3.0 catalogue rule — not probabilistic AI).
          </p>
        </div>

        {/* Recommended Services Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          {currentChoice.recommendedServiceIds.map((svcId, idx) => {
            const svc = SERVICES_CATALOGUE.find((s) => s.id === svcId) || SERVICES_CATALOGUE[0];
            const pricing = getPayablePaise(svc.listPricePaise);
            const isBundled = bundleServiceIds.includes(svc.id);

            const dimensionContexts = svc.mappedDimensions.map((d) => {
              const dim = dimensions.find((item) => item.dimension === d);
              if (!dim) return `${d}: Unassessed`;
              if (dim.notApplicable) return `${d}: N/A`;
              return `${d}: ${dim.score !== null ? `${dim.score}/5` : "Unassessed"}`;
            });

            return (
              <MotionCard
                key={svc.id}
                className="p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#5145cd] bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                        {svc.id}
                      </span>
                      <StatusBadge
                        label={idx === 0 ? "Primary Match" : "Complementary Step"}
                        tone={idx === 0 ? "primary" : "neutral"}
                        size="sm"
                      />
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="text-base font-extrabold text-zinc-900">
                        {formatINR(pricing.payablePaise)}
                      </span>
                      {pricing.discountPaise > 0 && (
                        <span className="ml-1.5 text-xs text-zinc-400 line-through">
                          {formatINR(svc.listPricePaise)}
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="text-base font-extrabold text-zinc-900">{svc.name}</h3>
                  <p className="text-xs text-zinc-600 leading-relaxed">{svc.shortOutcome}</p>

                  {/* Readiness Context Banner */}
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3 text-xs space-y-1">
                    <p className="font-semibold text-emerald-950 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Your Readiness Context for {svc.id}
                    </p>
                    <p className="text-emerald-900 text-[11px] leading-relaxed">
                      Addresses dimensions: <strong>{dimensionContexts.join(" · ")}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-zinc-400" />
                      {svc.durationMinutes === 0
                        ? "Slot-Free Async (48h)"
                        : `${svc.durationMinutes} min 1:1 session`}
                    </span>
                    <span>•</span>
                    <span>
                      Deliverable: <strong className="text-zinc-700">{svc.deliverableName}</strong> (48h SLA)
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleBundleService(svc.id)}
                    className={`tactile tactile-target w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      isBundled
                        ? "bg-red-50 border-red-200 text-red-600 hover:bg-red-100"
                        : "bg-[#F9F9FB] border-[#E2E8F0] text-[#0F172A] hover:bg-[#EEF2FF]"
                    }`}
                  >
                    {isBundled ? (
                      <>
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                        <span>Remove from Bundle</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 text-[#475569]" />
                        <span>Add to 3-Service Bundle</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onStartBooking(svc.id)}
                    className="tactile tactile-target w-full sm:w-auto px-4 py-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-bold transition-all shadow-sm shadow-[#6366F1]/25 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <span>Book Single Session</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </MotionCard>
            );
          })}
        </div>
      </MotionCard>
    </div>
  );
}
