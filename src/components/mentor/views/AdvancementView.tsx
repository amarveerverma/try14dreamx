"use client";

import * as React from "react";
import {
  Award,
  CheckCircle2,
  Clock,
  AlertCircle,
  TrendingUp,
  DollarSign,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Plus,
  X,
  Send,
  HelpCircle,
  Lock,
  Unlock,
} from "lucide-react";
import { MentorProfileData, ServiceApproval, getServiceById, formatINR } from "../types";
import { useAuth } from "@/lib/auth-context";

interface AdvancementViewProps {
  profile?: MentorProfileData;
  serviceApprovals: ServiceApproval[];
}

interface CustomServiceProposal {
  title: string;
  category: string;
  durationMinutes: number;
  proposedPricePaise: number;
  deliverableDescription: string;
}

export function AdvancementView({ profile, serviceApprovals }: AdvancementViewProps) {
  const { user } = useAuth();
  const [stats, setStats] = React.useState<{
    completedSessions: number;
    targetSessions: number;
    averageRating: number;
    targetRating: number;
    eligibleReviewsCount: number;
    targetReviews: number;
    reportDeliveryRate: number;
    isMilestoneUnlocked: boolean;
  }>({
    completedSessions: 0,
    targetSessions: 25,
    averageRating: 5.0,
    targetRating: 4.5,
    eligibleReviewsCount: 0,
    targetReviews: 10,
    reportDeliveryRate: 100.0,
    isMilestoneUnlocked: false,
  });

  const [applications, setApplications] = React.useState<any[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = React.useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  const [submitSuccess, setSubmitSuccess] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  // Form states for custom pricing application
  const [customPrices, setCustomPrices] = React.useState<Record<string, number>>({});
  const [newServices, setNewServices] = React.useState<CustomServiceProposal[]>([]);
  const [proposalTitle, setProposalTitle] = React.useState<string>("");
  const [proposalCategory, setProposalCategory] = React.useState<string>("Technical");
  const [proposalDuration, setProposalDuration] = React.useState<number>(60);
  const [proposalPriceInr, setProposalPriceInr] = React.useState<number>(1499);
  const [proposalDeliverable, setProposalDeliverable] = React.useState<string>("");

  // Fetch real advancement stats and applications
  const fetchAdvancementData = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch(`/api/mentor/advancement?mentorId=${user?.id || ""}`);
      const data = await res.json();
      if (res.ok && data.stats) {
        setStats(data.stats);
        setApplications(data.applications || []);
      }
    } catch (e) {
      console.warn("Could not fetch advancement data:", e);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  React.useEffect(() => {
    fetchAdvancementData();
  }, [fetchAdvancementData]);

  const approvedServices = serviceApprovals.filter((s) => s.status === "Approved");

  // Handle adding a custom service to proposal list
  const handleAddCustomService = () => {
    if (!proposalTitle.trim() || !proposalDeliverable.trim()) return;
    setNewServices((prev) => [
      ...prev,
      {
        title: proposalTitle.trim(),
        category: proposalCategory,
        durationMinutes: proposalDuration,
        proposedPricePaise: proposalPriceInr * 100,
        deliverableDescription: proposalDeliverable.trim(),
      },
    ]);
    setProposalTitle("");
    setProposalDeliverable("");
  };

  const handleRemoveCustomService = (index: number) => {
    setNewServices((prev) => prev.filter((_, i) => i !== index));
  };

  // Submit application
  const handleSubmitApplication = async () => {
    try {
      setIsSubmitting(true);
      setSubmitError(null);

      // Convert custom prices in rupees to paise
      const pricingPaise: Record<string, number> = {};
      Object.entries(customPrices).forEach(([code, inr]) => {
        if (inr > 0) pricingPaise[code] = inr * 100;
      });

      const res = await fetch("/api/mentor/advancement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestedPricing: pricingPaise,
          proposedServices: newServices,
          mentorId: user?.id,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit application");

      setSubmitSuccess("Advancement application submitted successfully to Admin Review Queue.");
      setIsModalOpen(false);
      fetchAdvancementData();
    } catch (e: any) {
      setSubmitError(e.message || "Failed to submit application");
    } finally {
      setIsSubmitting(false);
    }
  };

  const sessionsPercent = Math.min(100, Math.round((stats.completedSessions / stats.targetSessions) * 100));
  const reviewsPercent = Math.min(100, Math.round((stats.eligibleReviewsCount / stats.targetReviews) * 100));

  const latestApp = applications[0];

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* 1. Top Header Banner */}
      <div className="rounded-3xl border border-[#e7e7eb] bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#9333ea]/10 text-[#9333ea] text-xs font-bold uppercase tracking-wider mb-2">
              <Award className="w-3.5 h-3.5" />
              <span>Pillar 4: Mentor Advancement Program</span>
            </div>
            <h2 className="text-2xl font-extrabold text-[#171717] tracking-tight">
              Earned Autonomy: Custom Pricing &amp; Proprietary Services
            </h2>
            <p className="mt-1.5 text-xs text-[#66666f] max-w-2xl leading-relaxed">
              Complete 25 verified sessions with a ≥4.5 rating to unlock Level 2 privileges. Advanced Mentors set their own rates and propose bespoke consultation offerings.
            </p>
          </div>

          <div className="self-start sm:self-auto shrink-0">
            {stats.isMilestoneUnlocked ? (
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#16834a]/10 border border-[#16834a]/30 text-[#16834a] text-xs font-bold shadow-2xs">
                <Unlock className="w-4 h-4" />
                <span>Level 2 Unlocked: Eligible to Apply</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-[#66666f] text-xs font-semibold shadow-2xs">
                <Lock className="w-4 h-4 text-[#5145cd]" />
                <span>Level 1: Accredited Mentor</span>
              </div>
            )}
          </div>
        </div>

        {submitSuccess && (
          <div className="mt-4 p-3.5 rounded-xl bg-[#16834a]/10 border border-[#16834a]/20 text-[#16834a] text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{submitSuccess}</span>
            </div>
            <button
              onClick={() => setSubmitSuccess(null)}
              className="text-xs font-bold text-[#16834a] hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* 2. Four Progression Milestone Meters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Completed Sessions */}
        <div className="rounded-2xl border border-[#e7e7eb] bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-[#66666f] mb-1 font-semibold">
              <span>Completed Sessions</span>
              <span className="font-mono text-[#5145cd] font-bold">
                {stats.completedSessions} / {stats.targetSessions}
              </span>
            </div>
            <div className="text-2xl font-extrabold text-[#171717] tracking-tight">
              {stats.completedSessions}
              <span className="text-xs font-normal text-[#66666f] ml-1">sessions</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="w-full h-2 rounded-full bg-[#fafafc] border border-[#e7e7eb] overflow-hidden">
              <div
                className="h-full bg-[#5145cd] transition-all duration-500 rounded-full"
                style={{ width: `${sessionsPercent}%` }}
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[10px] text-[#66666f] font-mono">
              <span>{sessionsPercent}% done</span>
              <span>{Math.max(0, stats.targetSessions - stats.completedSessions)} remaining</span>
            </div>
          </div>
        </div>

        {/* Metric 2: Average Rating */}
        <div className="rounded-2xl border border-[#e7e7eb] bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-[#66666f] mb-1 font-semibold">
              <span>Average Rating</span>
              <span className="font-mono text-[#16834a] font-bold">≥4.5 Target</span>
            </div>
            <div className="text-2xl font-extrabold text-[#171717] tracking-tight">
              ★ {stats.averageRating.toFixed(1)}
              <span className="text-xs font-normal text-[#66666f] ml-1">/ 5.0</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="w-full h-2 rounded-full bg-[#fafafc] border border-[#e7e7eb] overflow-hidden">
              <div
                className="h-full bg-[#16834a] transition-all duration-500 rounded-full"
                style={{ width: `${Math.min(100, (stats.averageRating / 5.0) * 100)}%` }}
              />
            </div>
            <div className="mt-1.5 text-[10px] text-[#16834a] font-semibold">
              {stats.averageRating >= 4.5 ? "✓ Meets Bar Raiser Standard" : "Keep above 4.5"}
            </div>
          </div>
        </div>

        {/* Metric 3: Eligible Reviews */}
        <div className="rounded-2xl border border-[#e7e7eb] bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-[#66666f] mb-1 font-semibold">
              <span>Verified Reviews</span>
              <span className="font-mono text-[#d97706] font-bold">
                {stats.eligibleReviewsCount} / {stats.targetReviews}
              </span>
            </div>
            <div className="text-2xl font-extrabold text-[#171717] tracking-tight">
              {stats.eligibleReviewsCount}
              <span className="text-xs font-normal text-[#66666f] ml-1">reviews</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="w-full h-2 rounded-full bg-[#fafafc] border border-[#e7e7eb] overflow-hidden">
              <div
                className="h-full bg-[#d97706] transition-all duration-500 rounded-full"
                style={{ width: `${reviewsPercent}%` }}
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[10px] text-[#66666f] font-mono">
              <span>{reviewsPercent}% collected</span>
              <span>Min. 10 needed</span>
            </div>
          </div>
        </div>

        {/* Metric 4: Report Delivery SLA */}
        <div className="rounded-2xl border border-[#e7e7eb] bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-[#66666f] mb-1 font-semibold">
              <span>48h Report SLA</span>
              <span className="font-mono text-[#16834a] font-bold">100% Target</span>
            </div>
            <div className="text-2xl font-extrabold text-[#16834a] tracking-tight">
              {stats.reportDeliveryRate.toFixed(0)}%
              <span className="text-xs font-normal text-[#66666f] ml-1">compliance</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="w-full h-2 rounded-full bg-[#fafafc] border border-[#e7e7eb] overflow-hidden">
              <div className="h-full bg-[#16834a] transition-all duration-500 rounded-full w-full" />
            </div>
            <div className="mt-1.5 text-[10px] text-[#16834a] font-semibold">
              ✓ Zero deliverable SLA breaches
            </div>
          </div>
        </div>
      </div>

      {/* 3. In-Flight Application Status (If any submitted) */}
      {latestApp && (
        <div className="rounded-2xl border border-[#5145cd]/30 bg-[#5145cd]/5 p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#5145cd]/15">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5145cd]">
                Submitted Advancement Application
              </span>
              <h3 className="text-base font-extrabold text-[#171717] mt-0.5">
                Application DX-ADV-{latestApp.id?.slice(0, 8)}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  latestApp.status === "approved"
                    ? "bg-[#16834a] text-white"
                    : latestApp.status === "partially_approved"
                    ? "bg-[#d97706] text-white"
                    : latestApp.status === "rejected"
                    ? "bg-[#dc2626] text-white"
                    : "bg-[#5145cd] text-white"
                }`}
              >
                {latestApp.status.replace("_", " ")}
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="text-[#66666f]">Submitted On:</span>
              <div className="font-semibold text-[#171717] mt-0.5 font-mono">
                {new Date(latestApp.created_at).toLocaleDateString("en-IN")}
              </div>
            </div>
            <div>
              <span className="text-[#66666f]">Requested Pricing Overrides:</span>
              <div className="font-semibold text-[#171717] mt-0.5">
                {Object.keys(latestApp.requested_pricing || {}).length} services modified
              </div>
            </div>
            <div>
              <span className="text-[#66666f]">Bespoke Services Proposed:</span>
              <div className="font-semibold text-[#171717] mt-0.5">
                {Array.isArray(latestApp.proposed_custom_services)
                  ? latestApp.proposed_custom_services.length
                  : 0}{" "}
                services
              </div>
            </div>
          </div>

          {latestApp.admin_notes && (
            <div className="mt-4 p-3 rounded-xl bg-white border border-[#e7e7eb] text-xs">
              <span className="font-bold text-[#171717]">Reviewer Feedback: </span>
              <span className="text-[#66666f]">{latestApp.admin_notes}</span>
            </div>
          )}
        </div>
      )}

      {/* 4. Active Pricing Table & Custom Pricing Action */}
      <div className="rounded-3xl border border-[#e7e7eb] bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-lg font-bold text-[#171717]">
              Current Service Baseline Pricing vs Custom Rates
            </h3>
            <p className="text-xs text-[#66666f] mt-0.5">
              Review current approved prices and request custom pricing rates after meeting advancement criteria.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5145cd] text-white text-xs font-bold hover:bg-[#4336be] transition-colors shadow-xs self-start sm:self-auto cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Apply for Custom Pricing &amp; Services</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#e7e7eb] text-[#66666f] font-semibold">
                <th className="pb-3 pl-2">Service Code</th>
                <th className="pb-3">Title</th>
                <th className="pb-3">Duration</th>
                <th className="pb-3">Platform Standard</th>
                <th className="pb-3">Your 85% Take</th>
                <th className="pb-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e7e7eb]">
              {serviceApprovals.map((approval) => {
                const def = getServiceById(approval.serviceId);
                const isApproved = approval.status === "Approved";
                const customInr = customPrices[approval.serviceId];

                return (
                  <tr key={approval.serviceId} className="hover:bg-[#fafafc] transition-colors">
                    <td className="py-3.5 pl-2 font-mono font-bold text-[#5145cd]">{def.id}</td>
                    <td className="py-3.5 font-bold text-[#171717]">{def.name}</td>
                    <td className="py-3.5 text-[#66666f]">{def.durationMinutes} mins</td>
                    <td className="py-3.5 font-mono font-semibold text-[#171717]">
                      {formatINR(def.listPricePaise)}
                    </td>
                    <td className="py-3.5 font-mono font-bold text-[#16834a]">
                      {formatINR(Math.round(def.listPricePaise * 0.85))}
                    </td>
                    <td className="py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          isApproved
                            ? "bg-[#16834a]/10 text-[#16834a]"
                            : "bg-[#fafafc] text-[#66666f] border border-[#e7e7eb]"
                        }`}
                      >
                        {isApproved ? "Approved & Active" : "Pending Qualification"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Custom Pricing & Service Application Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-[#e7e7eb] max-w-2xl w-full p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-[#e7e7eb]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#5145cd]">
                  Advancement Application
                </span>
                <h3 className="text-lg font-extrabold text-[#171717]">
                  Request Custom Pricing &amp; Bespoke Services
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-[#66666f] hover:text-[#171717] hover:bg-[#fafafc]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {submitError && (
              <div className="mt-4 p-3 rounded-xl bg-[#dc2626]/10 border border-[#dc2626]/20 text-[#dc2626] text-xs font-semibold">
                {submitError}
              </div>
            )}

            <div className="mt-6 space-y-6">
              {/* Part 1: Custom Pricing for Approved Services */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#171717] mb-2">
                  1. Propose Custom Rates for Approved Services (INR)
                </h4>
                <p className="text-xs text-[#66666f] mb-3">
                  Set proposed student prices. Standard cap is up to 2.5x baseline during initial advancement review.
                </p>

                <div className="space-y-3">
                  {approvedServices.slice(0, 4).map((s) => {
                    const def = getServiceById(s.serviceId);
                    return (
                      <div
                        key={s.serviceId}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-[#5145cd]">{def.id}: </span>
                          <span className="font-semibold text-[#171717]">{def.name}</span>
                          <span className="text-[#66666f] ml-2">(Standard: {formatINR(def.listPricePaise)})</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[#66666f] font-mono">₹</span>
                          <input
                            type="number"
                            placeholder={(def.listPricePaise / 100).toString()}
                            value={customPrices[s.serviceId] || ""}
                            onChange={(e) =>
                              setCustomPrices({
                                ...customPrices,
                                [s.serviceId]: Number(e.target.value),
                              })
                            }
                            className="w-24 p-1.5 rounded-lg border border-[#e7e7eb] bg-white font-mono text-xs font-bold text-[#171717] focus:border-[#5145cd] focus:outline-none"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Part 2: Propose Proprietary Service */}
              <div className="pt-4 border-t border-[#e7e7eb]">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#171717] mb-2">
                  2. Propose Bespoke Mentorship Service
                </h4>
                <p className="text-xs text-[#66666f] mb-3">
                  Offer a specialized teardown or workshop unique to your domain expertise (e.g. &quot;Distributed Storage Deep Dive&quot;).
                </p>

                <div className="space-y-3 p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                  <div>
                    <label className="text-[11px] font-bold text-[#171717] block mb-1">
                      Service Title *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Staff+ Engineering Promotion Dossier Teardown"
                      value={proposalTitle}
                      onChange={(e) => setProposalTitle(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#e7e7eb] bg-white text-xs text-[#171717] focus:border-[#5145cd] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-[#171717] block mb-1">Category</label>
                      <select
                        value={proposalCategory}
                        onChange={(e) => setProposalCategory(e.target.value)}
                        className="w-full p-2 rounded-xl border border-[#e7e7eb] bg-white text-xs text-[#171717] focus:border-[#5145cd] focus:outline-none"
                      >
                        <option value="Technical">Technical</option>
                        <option value="Interview Prep">Interview Prep</option>
                        <option value="Career Strategy">Career Strategy</option>
                        <option value="Executive Advisory">Executive Advisory</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-[#171717] block mb-1">Duration (min)</label>
                      <input
                        type="number"
                        value={proposalDuration}
                        onChange={(e) => setProposalDuration(Number(e.target.value))}
                        className="w-full p-2 rounded-xl border border-[#e7e7eb] bg-white text-xs font-mono text-[#171717] focus:border-[#5145cd] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-[#171717] block mb-1">Price (₹)</label>
                      <input
                        type="number"
                        value={proposalPriceInr}
                        onChange={(e) => setProposalPriceInr(Number(e.target.value))}
                        className="w-full p-2 rounded-xl border border-[#e7e7eb] bg-white text-xs font-mono text-[#171717] focus:border-[#5145cd] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#171717] block mb-1">
                      Deliverable &amp; Scope Description *
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Detail the 48-hour deliverable (e.g. written promotion pitch audit, system design checklist)..."
                      value={proposalDeliverable}
                      onChange={(e) => setProposalDeliverable(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#e7e7eb] bg-white text-xs text-[#171717] focus:border-[#5145cd] focus:outline-none resize-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleAddCustomService}
                    disabled={!proposalTitle.trim() || !proposalDeliverable.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#e7e7eb] text-xs font-bold text-[#5145cd] hover:border-[#5145cd]/40 transition-colors disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Application Proposals</span>
                  </button>

                  {/* Added custom services list */}
                  {newServices.length > 0 && (
                    <div className="mt-2 space-y-2 pt-2 border-t border-[#e7e7eb]">
                      {newServices.map((srv, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2.5 rounded-lg bg-white border border-[#e7e7eb] text-xs"
                        >
                          <div>
                            <span className="font-bold text-[#171717]">{srv.title}</span>
                            <span className="text-[#66666f] ml-2">
                              ({srv.durationMinutes} min • ₹{srv.proposedPricePaise / 100})
                            </span>
                          </div>
                          <button
                            onClick={() => handleRemoveCustomService(idx)}
                            className="text-[#dc2626] font-bold hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-[#e7e7eb] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2.5 rounded-xl border border-[#e7e7eb] text-xs font-bold text-[#66666f] hover:text-[#171717]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitApplication}
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#5145cd] text-white text-xs font-bold hover:bg-[#4336be] transition-colors shadow-xs disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmitting ? "Submitting..." : "Submit to Admin Review Queue"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
