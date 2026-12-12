"use client";

import * as React from "react";
import { StatusBadge } from "../StatusBadge";
import {
  MentorProfileData,
  ServiceApproval,
  formatINR,
  getToneForStatus,
} from "../types";
import {
  ADVANCEMENT_REQUIREMENTS,
  CUSTOM_PRICING_BOUNDS,
  MVP_SERVICES_LIST,
  calculateApprovedCommercialSplit,
} from "@/config";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  Send,
  Trash2,
  Unlock,
  Loader2,
} from "lucide-react";

interface AdvancementViewProps {
  profile: MentorProfileData;
  serviceApprovals: ServiceApproval[];
}

interface EligibilityChecks {
  sessionsMet: boolean;
  ratingMet: boolean;
  reviewsMet: boolean;
  slaMet: boolean;
  noShowMet: boolean;
  standingMet: boolean;
  complaintsMet: boolean;
}

interface AdvancementStats {
  completedSessions: number;
  targetSessions: number;
  averageRating: number;
  targetRating: number;
  eligibleReviewsCount: number;
  targetReviews: number;
  reportDeliveryRate: number;
  targetSlaRate: number;
  noShowRate: number;
  maxNoShowRate: number;
  accountStatus: string;
  unresolvedSeriousComplaints: number;
  isMilestoneUnlocked: boolean;
  progressPct: number;
  checks: EligibilityChecks;
}

interface PricingRequestItem {
  id: string;
  application_id: string;
  service_code: string;
  requested_price_paise: number;
  approved_price_paise: number | null;
  status: string;
  reviewer_notes: string | null;
}

interface CustomProposalItem {
  id: string;
  application_id: string;
  title: string;
  category: string;
  duration_minutes: number;
  proposed_price_paise: number;
  approved_price_paise: number | null;
  deliverable_spec: string;
  status: string;
  reviewer_notes: string | null;
}

interface AdvancementApplicationItem {
  id: string;
  status: string;
  justification_notes: string | null;
  admin_notes: string | null;
  created_at: string;
}

interface CustomServiceProposalDraft {
  title: string;
  category: string;
  durationMinutes: number;
  proposedPriceRupees: number;
  deliverableSpec: string;
}

export function AdvancementView({
  profile,
  serviceApprovals,
}: AdvancementViewProps) {
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const [advancementStatus, setAdvancementStatus] = React.useState("level_1");
  const [accredited, setAccredited] = React.useState(false);
  const [stats, setStats] = React.useState<AdvancementStats>({
    completedSessions: 0,
    targetSessions: ADVANCEMENT_REQUIREMENTS.requiredCompletedSessions,
    averageRating: 0,
    targetRating: ADVANCEMENT_REQUIREMENTS.requiredMinAvgRating,
    eligibleReviewsCount: 0,
    targetReviews: ADVANCEMENT_REQUIREMENTS.requiredMinReviewsCount,
    reportDeliveryRate: 100,
    targetSlaRate: ADVANCEMENT_REQUIREMENTS.requiredMinOnTimeSlaRate,
    noShowRate: 0,
    maxNoShowRate: ADVANCEMENT_REQUIREMENTS.requiredMaxNoShowRate,
    accountStatus: "active",
    unresolvedSeriousComplaints: 0,
    isMilestoneUnlocked: false,
    progressPct: 0,
    checks: {
      sessionsMet: false,
      ratingMet: false,
      reviewsMet: false,
      slaMet: true,
      noShowMet: true,
      standingMet: true,
      complaintsMet: true,
    },
  });

  const [applications, setApplications] = React.useState<
    AdvancementApplicationItem[]
  >([]);
  const [pricingRequests, setPricingRequests] = React.useState<
    PricingRequestItem[]
  >([]);
  const [customProposals, setCustomProposals] = React.useState<
    CustomProposalItem[]
  >([]);
  const [activeCustomPricing, setActiveCustomPricing] = React.useState<
    Array<{ service_code: string; custom_price_paise: number }>
  >([]);
  const [activeCustomServices, setActiveCustomServices] = React.useState<
    Array<{ id: string; title: string; price_paise: number; duration_minutes: number }>
  >([]);

  const [customRupeesByCode, setCustomRupeesByCode] = React.useState<
    Record<string, string>
  >({});
  const [proposalDrafts, setProposalDrafts] = React.useState<
    CustomServiceProposalDraft[]
  >([]);
  const [justificationNotes, setJustificationNotes] = React.useState("");

  const loadAdvancement = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/mentor/advancement");
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to load advancement progress.");
        return;
      }
      setAdvancementStatus(data.advancementStatus || "level_1");
      setAccredited(Boolean(data.accredited));
      if (data.stats) setStats(data.stats);
      setApplications(data.applications || []);
      setPricingRequests(data.pricingRequests || []);
      setCustomProposals(data.customProposals || []);
      setActiveCustomPricing(data.customPricing || []);
      setActiveCustomServices(data.customServices || []);
    } catch {
      setErrorMsg("Network error loading advancement program.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAdvancement();
  }, [loadAdvancement]);

  const approvedServiceCodes = new Set(
    serviceApprovals
      .filter((a) => a.status === "Approved")
      .map((a) => a.serviceId)
  );

  const selectableServices = MVP_SERVICES_LIST.filter(
    (s) => approvedServiceCodes.size === 0 || approvedServiceCodes.has(s.code)
  );

  const addProposalDraft = () => {
    setProposalDrafts((prev) => [
      ...prev,
      {
        title: "",
        category: "Architecture Review",
        durationMinutes: 60,
        proposedPriceRupees: 1499,
        deliverableSpec: "",
      },
    ]);
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const requestedPricing: Record<string, number> = {};
    for (const [code, val] of Object.entries(customRupeesByCode)) {
      const num = Number(val);
      if (val.trim() && Number.isFinite(num) && num > 0) {
        requestedPricing[code] = Math.round(num * 100);
      }
    }

    const proposedCustomServices = proposalDrafts
      .filter((p) => p.title.trim() || p.deliverableSpec.trim())
      .map((p) => ({
        title: p.title.trim(),
        category: p.category,
        durationMinutes: p.durationMinutes,
        proposedPricePaise: Math.round(p.proposedPriceRupees * 100),
        deliverableSpec: p.deliverableSpec.trim(),
      }));

    if (
      Object.keys(requestedPricing).length === 0 &&
      proposedCustomServices.length === 0
    ) {
      setErrorMsg(
        "Enter at least one custom price override or propose a custom service."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/mentor/advancement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestedPricing,
          proposedCustomServices,
          justificationNotes: justificationNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to submit advancement application.");
        return;
      }
      setSuccessMsg(
        "Advancement application submitted! Each pricing adjustment and custom service proposal will be reviewed independently."
      );
      setCustomRupeesByCode({});
      setProposalDrafts([]);
      setJustificationNotes("");
      await loadAdvancement();
    } catch {
      setErrorMsg("Network error submitting advancement application.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl bg-white border border-[#E7E7EB] p-12 flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-[#5145CD]" />
        <p className="text-xs text-[#73737C]">
          Evaluating live 25-session Level-2 Advancement criteria...
        </p>
      </div>
    );
  }

  const remainingSessions = Math.max(0, stats.targetSessions - stats.completedSessions);

  const criteriaRows = [
    {
      label: `Completed Sessions: ${stats.completedSessions} / ${stats.targetSessions}`,
      badge: stats.checks.sessionsMet ? "Met" : `${remainingSessions} left`,
      met: stats.checks.sessionsMet,
    },
    {
      label: `Average Rating >= ${stats.targetRating}★ (${stats.averageRating.toFixed(1)}★)`,
      badge: stats.checks.ratingMet ? "Met" : "Pending",
      met: stats.checks.ratingMet,
    },
    {
      label: `Total Blind Reviews >= ${stats.targetReviews} (${stats.eligibleReviewsCount})`,
      badge: stats.checks.reviewsMet ? "Met" : `${Math.max(0, stats.targetReviews - stats.eligibleReviewsCount)} left`,
      met: stats.checks.reviewsMet,
    },
    {
      label: `48h Report SLA >= ${stats.targetSlaRate}% (${stats.reportDeliveryRate}%)`,
      badge: stats.checks.slaMet ? "Met" : "Below",
      met: stats.checks.slaMet,
    },
    {
      label: `No-Show Rate <= ${stats.maxNoShowRate}% (${stats.noShowRate}%)`,
      badge: stats.checks.noShowMet ? "Met" : "High",
      met: stats.checks.noShowMet,
    },
    {
      label: `Account Standing (${stats.accountStatus})`,
      badge: stats.checks.standingMet && accredited ? "Met" : "Gated",
      met: stats.checks.standingMet && accredited,
    },
    {
      label: `Unresolved Serious Complaints: ${stats.unresolvedSeriousComplaints}`,
      badge: stats.checks.complaintsMet ? "Met" : "Open",
      met: stats.checks.complaintsMet,
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. Header Card + Progress Bar + 7-Criterion Checklist (Stitch 12_advancement) */}
      <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#3828B5]">
                <Award className="h-3 w-3" />
                Level-2 Advancement Program
              </span>
              <StatusBadge
                label={advancementStatus.replace(/_/g, " ")}
                tone={getToneForStatus(advancementStatus)}
              />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
              Custom Pricing &amp; Bespoke Service Autonomy — {profile.displayName}
            </h1>
            <p className="text-xs sm:text-sm text-[#73737C] max-w-3xl">
              After meeting all 7 operational quality gates (including 25 completed sessions and &ge;4.5★ across &ge;10 reviews), apply for custom list rates (₹
              {CUSTOM_PRICING_BOUNDS.minPricePaise / 100}–₹
              {CUSTOM_PRICING_BOUNDS.maxPricePaise / 100}) and bespoke 1:1 offerings. DreamX keeps 20% commission and mentors take home 80% net.
            </p>
          </div>

          <div className="shrink-0">
            {stats.isMilestoneUnlocked ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-[#16834A]">
                <Unlock className="h-3.5 w-3.5" />
                <span>Eligible to Apply</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E7EB] bg-[#F7F7F8] px-3.5 py-1.5 text-xs font-semibold text-[#52525B]">
                <Lock className="h-3.5 w-3.5 text-[#5145CD]" />
                <span>Level 1 Fixed Pricing ({stats.progressPct}%)</span>
              </span>
            )}
          </div>
        </div>

        {/* Full-width Progress Track */}
        <div className="h-2 w-full rounded-full bg-[#E7E7EB] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#5145CD] transition-all"
            style={{ width: `${Math.max(4, stats.progressPct)}%` }}
          />
        </div>

        {/* 7-Criterion Checklist (3-Col Compact Pills) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {criteriaRows.map((c) => (
            <div
              key={c.label}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3.5 py-2.5 text-xs"
            >
              <span className="flex items-center gap-2 min-w-0">
                {c.met ? (
                  <CheckCircle2 className="h-4 w-4 text-[#16834A] shrink-0" />
                ) : (
                  <Clock className="h-4 w-4 text-[#5145CD] shrink-0" />
                )}
                <span className="font-medium text-[#18181B] truncate">{c.label}</span>
              </span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  c.met
                    ? "bg-emerald-100 text-[#16834A]"
                    : "bg-[#EEF2FF] text-[#3828B5]"
                }`}
              >
                {c.badge}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Active Level-2 Approvals */}
      {(activeCustomPricing.length > 0 || activeCustomServices.length > 0) && (
        <div className="rounded-2xl bg-white border border-emerald-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#18181B]">
            Active Approved Level-2 Rates &amp; Custom Services
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeCustomPricing.map((cp) => {
              const split = calculateApprovedCommercialSplit(cp.custom_price_paise);
              return (
                <div
                  key={cp.service_code}
                  className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-xs"
                >
                  <div className="font-bold text-[#18181B]">
                    {cp.service_code} Custom List Price:{" "}
                    <span className="font-mono tabular-nums">{formatINR(split.listPricePaise)}</span>
                  </div>
                  <div className="text-[#16834A] font-mono tabular-nums font-semibold mt-0.5">
                    Mentor Net (80%): {formatINR(split.mentorNetPaise)}
                  </div>
                </div>
              );
            })}
            {activeCustomServices.map((cs) => {
              const split = calculateApprovedCommercialSplit(cs.price_paise);
              return (
                <div
                  key={cs.id}
                  className="rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/45 p-3 text-xs"
                >
                  <div className="font-bold text-[#18181B]">{cs.title}</div>
                  <div className="text-[#73737C] font-mono tabular-nums">
                    {cs.duration_minutes}m • List {formatINR(split.listPricePaise)} • Net (80%){" "}
                    {formatINR(split.mentorNetPaise)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Alerts */}
      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-[#BA1A1A]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-[#16834A]">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 2. Submit Level-2 Pricing & Custom Service Request Form */}
      <form
        onSubmit={handleSubmitApplication}
        className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#18181B]">
              Submit Level-2 Pricing &amp; Custom Service Request
            </h3>
            <p className="text-xs text-[#73737C]">
              Admins review each custom price and service proposal independently.
            </p>
          </div>
          {!stats.isMilestoneUnlocked && (
            <span className="rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-3 py-1 text-[11px] font-semibold text-[#3828B5]">
              Unlocks at {stats.targetSessions} Completed Sessions ({remainingSessions} left)
            </span>
          )}
        </div>

        {/* Section A: Custom Pricing per Approved Service */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#73737C]">
            Optional Custom Pricing Overrides (INR, 80% Mentor Net)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {selectableServices.map((svc) => {
              const rawVal = customRupeesByCode[svc.code] || "";
              const rupeesNum = Number(rawVal);
              const split =
                rawVal.trim() && Number.isFinite(rupeesNum) && rupeesNum > 0
                  ? calculateApprovedCommercialSplit(Math.round(rupeesNum * 100))
                  : null;

              return (
                <div
                  key={svc.code}
                  className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#18181B]">
                      {svc.code} {svc.mvpDisplayTitle}
                    </span>
                    <span className="rounded border border-[#E7E7EB] bg-white px-2 py-0.5 font-mono text-[11px] text-[#73737C] tabular-nums">
                      Current {formatINR(svc.listPricePaise)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="number"
                      min={CUSTOM_PRICING_BOUNDS.minPricePaise / 100}
                      max={CUSTOM_PRICING_BOUNDS.maxPricePaise / 100}
                      placeholder="Proposed List Rate (₹)"
                      value={rawVal}
                      onChange={(e) =>
                        setCustomRupeesByCode((prev) => ({
                          ...prev,
                          [svc.code]: e.target.value,
                        }))
                      }
                      className="flex-1 rounded-xl border border-[#E7E7EB] bg-white px-3 py-2 text-xs font-mono text-[#18181B]"
                    />
                    {split && (
                      <span className="shrink-0 rounded-lg bg-emerald-100 px-2.5 py-2 font-mono text-xs font-bold text-[#16834A] tabular-nums">
                        {formatINR(split.mentorNetPaise)} Net
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section B: Bespoke Custom Service Proposals */}
        <div className="space-y-3 pt-2 border-t border-[#E7E7EB]">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#73737C]">
              Bespoke Custom 1:1 Service Proposal Builder
            </h4>
            <button
              type="button"
              onClick={addProposalDraft}
              className="tactile inline-flex items-center gap-1 rounded-xl bg-[#5145CD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3828B5] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Bespoke Proposal</span>
            </button>
          </div>

          {proposalDrafts.length === 0 ? (
            <p className="text-xs text-[#73737C]">
              No bespoke services added yet. Click &ldquo;Add Bespoke Proposal&rdquo; if proposing a specialized offering (₹
              {CUSTOM_PRICING_BOUNDS.minPricePaise / 100}–₹{CUSTOM_PRICING_BOUNDS.maxPricePaise / 100}).
            </p>
          ) : (
            <div className="space-y-3">
              {proposalDrafts.map((draft, idx) => {
                const split = calculateApprovedCommercialSplit(
                  Math.max(0, Math.round(draft.proposedPriceRupees * 100))
                );
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#18181B]">
                        Proposal #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setProposalDrafts((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#73737C] hover:text-[#BA1A1A] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        placeholder="Custom Title (e.g. L6 Distributed Systems Deep-Dive)"
                        value={draft.title}
                        onChange={(e) =>
                          setProposalDrafts((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, title: e.target.value } : p
                            )
                          )
                        }
                        className="sm:col-span-2 rounded-xl border border-[#E7E7EB] bg-white px-3 py-2 text-xs"
                      />
                      <select
                        value={draft.category}
                        onChange={(e) =>
                          setProposalDrafts((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, category: e.target.value } : p
                            )
                          )
                        }
                        className="rounded-xl border border-[#E7E7EB] bg-white px-3 py-2 text-xs"
                      >
                        <option value="Architecture Review">Architecture Review</option>
                        <option value="Interview Prep">Interview Prep</option>
                        <option value="Career Strategy">Career Strategy</option>
                        <option value="Leadership Coaching">Leadership Coaching</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                      <div>
                        <label className="block text-[11px] text-[#73737C] mb-1">
                          Duration (min)
                        </label>
                        <input
                          type="number"
                          min={15}
                          max={180}
                          value={draft.durationMinutes}
                          onChange={(e) =>
                            setProposalDrafts((prev) =>
                              prev.map((p, i) =>
                                i === idx
                                  ? { ...p, durationMinutes: Number(e.target.value) }
                                  : p
                              )
                            )
                          }
                          className="w-full rounded-xl border border-[#E7E7EB] bg-white px-3 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#73737C] mb-1">
                          Proposed Price (₹)
                        </label>
                        <input
                          type="number"
                          min={CUSTOM_PRICING_BOUNDS.minPricePaise / 100}
                          max={CUSTOM_PRICING_BOUNDS.maxPricePaise / 100}
                          value={draft.proposedPriceRupees}
                          onChange={(e) =>
                            setProposalDrafts((prev) =>
                              prev.map((p, i) =>
                                i === idx
                                  ? {
                                      ...p,
                                      proposedPriceRupees: Number(e.target.value),
                                    }
                                  : p
                              )
                            )
                          }
                          className="w-full rounded-xl border border-[#E7E7EB] bg-white px-3 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div className="pt-4">
                        <span className="inline-flex rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-mono font-bold text-[#16834A] tabular-nums">
                          80% Net {formatINR(split.mentorNetPaise)}
                        </span>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      placeholder="Exact deliverable specification & 48h report output..."
                      value={draft.deliverableSpec}
                      onChange={(e) =>
                        setProposalDrafts((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, deliverableSpec: e.target.value } : p
                          )
                        )
                      }
                      className="w-full rounded-xl border border-[#E7E7EB] bg-white p-2.5 text-xs"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#18181B] mb-1">
            Justification Notes for Review Committee
          </label>
          <textarea
            rows={2}
            value={justificationNotes}
            onChange={(e) => setJustificationNotes(e.target.value)}
            placeholder="Summarize candidate outcomes, specialist experience, or rubric depth supporting your request..."
            className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3 text-xs text-[#18181B]"
          />
        </div>

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={submitting || !stats.isMilestoneUnlocked}
            className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3828B5] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>Submit Advancement Application</span>
          </button>
        </div>
      </form>

      {/* 3. Past Applications */}
      {applications.length > 0 && (
        <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#18181B]">
            Submitted Applications &amp; Itemized Review Decisions ({applications.length})
          </h3>
          <div className="space-y-4">
            {applications.map((app) => {
              const appPricing = pricingRequests.filter(
                (r) => r.application_id === app.id
              );
              const appProposals = customProposals.filter(
                (p) => p.application_id === app.id
              );
              return (
                <div
                  key={app.id}
                  className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <Clock className="h-3.5 w-3.5 text-[#73737C]" />
                      <span className="font-mono font-bold text-[#18181B]">
                        {app.id.slice(0, 8)}
                      </span>
                      <span className="text-[#73737C]">
                        • {new Date(app.created_at).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                    <StatusBadge
                      label={app.status.replace(/_/g, " ")}
                      tone={getToneForStatus(app.status)}
                    />
                  </div>

                  {app.admin_notes && (
                    <div className="rounded-xl bg-white border border-[#E7E7EB] p-2.5 text-xs text-[#18181B]">
                      <strong>Committee Notes:</strong> {app.admin_notes}
                    </div>
                  )}

                  {appPricing.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase text-[#73737C]">
                        Custom Pricing Items
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {appPricing.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl bg-white border border-[#E7E7EB] p-2.5 text-xs flex items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-bold">{item.service_code}</span>:{" "}
                              <span className="font-mono tabular-nums">
                                Requested {formatINR(item.requested_price_paise)}
                                {item.approved_price_paise
                                  ? ` • Approved ${formatINR(item.approved_price_paise)}`
                                  : ""}
                              </span>
                              {item.reviewer_notes && (
                                <div className="text-[11px] text-[#73737C]">
                                  {item.reviewer_notes}
                                </div>
                              )}
                            </div>
                            <StatusBadge
                              label={item.status}
                              tone={getToneForStatus(item.status)}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {appProposals.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase text-[#73737C]">
                        Custom Service Proposals
                      </div>
                      <div className="space-y-2">
                        {appProposals.map((prop) => (
                          <div
                            key={prop.id}
                            className="rounded-xl bg-white border border-[#E7E7EB] p-2.5 text-xs flex items-start justify-between gap-2"
                          >
                            <div>
                              <div className="font-bold text-[#18181B]">
                                {prop.title} ({prop.duration_minutes}m)
                              </div>
                              <div className="text-[#73737C] font-mono tabular-nums">
                                Proposed {formatINR(prop.proposed_price_paise)}
                                {prop.approved_price_paise
                                  ? ` • Approved ${formatINR(prop.approved_price_paise)}`
                                  : ""}
                              </div>
                              {prop.reviewer_notes && (
                                <div className="text-[11px] text-[#73737C] mt-1">
                                  Note: {prop.reviewer_notes}
                                </div>
                              )}
                            </div>
                            <StatusBadge
                              label={prop.status}
                              tone={getToneForStatus(prop.status)}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
