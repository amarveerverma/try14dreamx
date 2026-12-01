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
  XCircle,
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

  // Draft Application Form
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
      <div className="rounded-xl bg-white border border-[#e7e7eb] p-12 flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-[#5145cd]" />
        <p className="text-xs text-[#66666f]">
          Evaluating live 25-session Level-2 Advancement criteria...
        </p>
      </div>
    );
  }

  const criteriaRows = [
    {
      label: `Completed Sessions (${stats.completedSessions} / ${stats.targetSessions})`,
      met: stats.checks.sessionsMet,
    },
    {
      label: `Average Rating (${stats.averageRating.toFixed(2)} / ${stats.targetRating}+)`,
      met: stats.checks.ratingMet,
    },
    {
      label: `Verified Reviews (${stats.eligibleReviewsCount} / ${stats.targetReviews}+)`,
      met: stats.checks.reviewsMet,
    },
    {
      label: `48h Report On-Time SLA (${stats.reportDeliveryRate}% / ${stats.targetSlaRate}%+)`,
      met: stats.checks.slaMet,
    },
    {
      label: `No-Show Rate (${stats.noShowRate}% / <=${stats.maxNoShowRate}%)`,
      met: stats.checks.noShowMet,
    },
    {
      label: `Account Standing (${stats.accountStatus} — active required)`,
      met: stats.checks.standingMet && accredited,
    },
    {
      label: `Unresolved Serious Disputes (${stats.unresolvedSeriousComplaints} open — 0 allowed)`,
      met: stats.checks.complaintsMet,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-xl bg-white border border-[#e7e7eb] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#5145cd]">
                <Award className="h-3 w-3" />
                Level-2 Advancement Program
              </span>
              <StatusBadge
                label={advancementStatus.replace(/_/g, " ")}
                tone={getToneForStatus(advancementStatus)}
              />
            </div>
            <h2 className="mt-2 text-lg font-bold text-[#171717]">
              Custom Pricing & Bespoke Service Autonomy — {profile.displayName}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#66666f] max-w-3xl">
              After meeting all 7 operational quality gates (including 25 completed sessions and &ge;4.5 rating across &ge;10 reviews), apply for custom list rates (₹
              {CUSTOM_PRICING_BOUNDS.minPricePaise / 100}–₹
              {CUSTOM_PRICING_BOUNDS.maxPricePaise / 100}) and bespoke 1:1 offerings. DreamX keeps 20% commission and mentors take home 80% net.
            </p>
          </div>

          <div className="shrink-0">
            {stats.isMilestoneUnlocked ? (
              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800">
                <Unlock className="h-4 w-4" />
                <span>Eligible to Apply</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-lg border border-[#e7e7eb] bg-[#fafafc] px-4 py-2 text-xs font-semibold text-[#66666f]">
                <Lock className="h-4 w-4 text-[#5145cd]" />
                <span>Level 1 Fixed Pricing ({stats.progressPct}%)</span>
              </div>
            )}
          </div>
        </div>

        {/* 7-Criterion Checklist */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-4 border-t border-[#e7e7eb]">
          {criteriaRows.map((c) => (
            <div
              key={c.label}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                c.met
                  ? "border-emerald-200 bg-emerald-50/50 text-emerald-900"
                  : "border-[#e7e7eb] bg-[#fafafc] text-[#66666f]"
              }`}
            >
              {c.met ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-zinc-400 shrink-0" />
              )}
              <span className="font-medium">{c.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Active Level-2 Approvals */}
      {(activeCustomPricing.length > 0 || activeCustomServices.length > 0) && (
        <div className="rounded-xl bg-white border border-emerald-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#171717]">
            Active Approved Level-2 Rates & Custom Services
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeCustomPricing.map((cp) => {
              const split = calculateApprovedCommercialSplit(cp.custom_price_paise);
              return (
                <div
                  key={cp.service_code}
                  className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 text-xs"
                >
                  <div className="font-bold text-[#171717]">
                    {cp.service_code} Custom List Price:{" "}
                    {formatINR(split.listPricePaise)}
                  </div>
                  <div className="text-emerald-800 font-semibold mt-0.5">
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
                  className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 text-xs"
                >
                  <div className="font-bold text-[#171717]">{cs.title}</div>
                  <div className="text-[#66666f]">
                    {cs.duration_minutes}m • List {formatINR(split.listPricePaise)} •
                    Net (80%) {formatINR(split.mentorNetPaise)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Alerts */}
      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Application Submission Form */}
      <form
        onSubmit={handleSubmitApplication}
        className="rounded-xl bg-white border border-[#e7e7eb] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#171717]">
              Submit Level-2 Pricing & Custom Service Request
            </h3>
            <p className="text-xs text-[#66666f]">
              Admins may approve some items and reject others independently (`partially_approved`).
            </p>
          </div>
          {!stats.isMilestoneUnlocked && (
            <StatusBadge label="Eligibility Locked Until 25 Sessions" tone="warning" />
          )}
        </div>

        {/* Section A: Custom Pricing per Approved Service */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#66666f]">
            A. Optional Custom Pricing Overrides (INR, 80% Mentor Net)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                  className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#171717]">
                      {svc.code} • {svc.mvpDisplayTitle}
                    </span>
                    <span className="text-[#66666f]">
                      Base: {formatINR(svc.listPricePaise)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#66666f]">₹</span>
                    <input
                      type="number"
                      min={CUSTOM_PRICING_BOUNDS.minPricePaise / 100}
                      max={CUSTOM_PRICING_BOUNDS.maxPricePaise / 100}
                      placeholder="Leave blank to keep base rate"
                      value={rawVal}
                      onChange={(e) =>
                        setCustomRupeesByCode((prev) => ({
                          ...prev,
                          [svc.code]: e.target.value,
                        }))
                      }
                      className="flex-1 rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
                    />
                  </div>
                  {split && (
                    <div className="text-[11px] font-medium text-emerald-700">
                      Mentor Net (80%): {formatINR(split.mentorNetPaise)} • Fee (20%):{" "}
                      {formatINR(split.platformFeePaise)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Section B: Custom Service Proposals */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#66666f]">
              B. Optional New Custom Service Proposals
            </h4>
            <button
              type="button"
              onClick={addProposalDraft}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#5145cd] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Custom Service Proposal</span>
            </button>
          </div>

          {proposalDrafts.length === 0 ? (
            <p className="text-xs text-[#66666f]">
              No bespoke services added. Click &ldquo;Add Custom Service Proposal&rdquo; above if proposing a specialized offering.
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
                    className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#171717]">
                        Proposal #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setProposalDrafts((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="text-zinc-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        placeholder="Title (e.g. L6 Distributed Systems Deep-Dive)"
                        value={draft.title}
                        onChange={(e) =>
                          setProposalDrafts((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, title: e.target.value } : p
                            )
                          )
                        }
                        className="sm:col-span-2 rounded-lg border border-[#e7e7eb] bg-white px-3 py-2 text-xs"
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
                        className="rounded-lg border border-[#e7e7eb] bg-white px-3 py-2 text-xs"
                      >
                        <option value="Architecture Review">Architecture Review</option>
                        <option value="Interview Prep">Interview Prep</option>
                        <option value="Career Strategy">Career Strategy</option>
                        <option value="Leadership Coaching">Leadership Coaching</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                      <div>
                        <label className="block text-[11px] text-[#66666f] mb-1">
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
                                  ? {
                                      ...p,
                                      durationMinutes: Number(e.target.value),
                                    }
                                  : p
                              )
                            )
                          }
                          className="w-full rounded-lg border border-[#e7e7eb] bg-white px-3 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#66666f] mb-1">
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
                          className="w-full rounded-lg border border-[#e7e7eb] bg-white px-3 py-1.5 text-xs"
                        />
                      </div>
                      <div className="text-xs font-semibold text-emerald-700 pt-4">
                        Mentor Net (80%): {formatINR(split.mentorNetPaise)}
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      placeholder="Exact deliverable specification & 48h report output..."
                      value={draft.deliverableSpec}
                      onChange={(e) =>
                        setProposalDrafts((prev) =>
                          prev.map((p, i) =>
                            i === idx
                              ? { ...p, deliverableSpec: e.target.value }
                              : p
                          )
                        )
                      }
                      className="w-full rounded-lg border border-[#e7e7eb] bg-white p-2.5 text-xs"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Justification Notes */}
        <div>
          <label className="block text-xs font-semibold text-[#171717] mb-1">
            Justification Notes for Review Committee
          </label>
          <textarea
            rows={3}
            value={justificationNotes}
            onChange={(e) => setJustificationNotes(e.target.value)}
            placeholder="Summarize candidate outcomes, specialist experience, or rubric depth supporting your request..."
            className="w-full rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3 text-xs text-[#171717]"
          />
        </div>

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={submitting || !stats.isMilestoneUnlocked}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#5145cd] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4035b3] disabled:opacity-50 disabled:cursor-not-allowed"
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

      {/* Past Applications & Normalized Itemized Outcomes */}
      {applications.length > 0 && (
        <div className="rounded-xl bg-white border border-[#e7e7eb] p-5 sm:p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#171717]">
            Submitted Applications & Itemized Review Decisions ({applications.length})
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
                  className="rounded-xl border border-[#e7e7eb] bg-[#fafafc] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <Clock className="h-3.5 w-3.5 text-zinc-400" />
                      <span className="font-mono font-bold text-[#171717]">
                        {app.id.slice(0, 8)}
                      </span>
                      <span className="text-[#66666f]">
                        • {new Date(app.created_at).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                    <StatusBadge
                      label={app.status.replace(/_/g, " ")}
                      tone={getToneForStatus(app.status)}
                    />
                  </div>

                  {app.admin_notes && (
                    <div className="rounded-lg bg-white border border-[#e7e7eb] p-2.5 text-xs text-[#171717]">
                      <strong>Committee Notes:</strong> {app.admin_notes}
                    </div>
                  )}

                  {appPricing.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase text-[#66666f]">
                        Custom Pricing Items
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {appPricing.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-lg bg-white border border-[#e7e7eb] p-2.5 text-xs flex items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-bold">{item.service_code}</span>:
                              Requested {formatINR(item.requested_price_paise)}
                              {item.approved_price_paise
                                ? ` • Approved ${formatINR(
                                    item.approved_price_paise
                                  )}`
                                : ""}
                              {item.reviewer_notes && (
                                <div className="text-[11px] text-[#66666f]">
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
                      <div className="text-[11px] font-bold uppercase text-[#66666f]">
                        Custom Service Proposals
                      </div>
                      <div className="space-y-2">
                        {appProposals.map((prop) => (
                          <div
                            key={prop.id}
                            className="rounded-lg bg-white border border-[#e7e7eb] p-2.5 text-xs flex items-start justify-between gap-2"
                          >
                            <div>
                              <div className="font-bold text-[#171717]">
                                {prop.title} ({prop.duration_minutes}m)
                              </div>
                              <div className="text-[#66666f]">
                                Proposed {formatINR(prop.proposed_price_paise)}
                                {prop.approved_price_paise
                                  ? ` • Approved ${formatINR(
                                      prop.approved_price_paise
                                    )}`
                                  : ""}
                              </div>
                              {prop.reviewer_notes && (
                                <div className="text-[11px] text-zinc-700 mt-1">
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
