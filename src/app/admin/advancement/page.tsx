"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Clock,
  AlertCircle,
  ShieldCheck,
  Search,
  Filter,
  DollarSign,
  Briefcase,
  ChevronRight,
  ArrowRight,
  X,
  Check,
  Building,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";

interface AdvancementApplication {
  id: string;
  mentor_id: string;
  completed_sessions_count: number;
  average_rating: number;
  eligible_reviews_count: number;
  report_delivery_rate: number;
  requested_pricing: Record<string, number>;
  proposed_custom_services: Array<{
    title: string;
    category: string;
    durationMinutes: number;
    proposedPricePaise: number;
    deliverableDescription: string;
  }>;
  status: "pending" | "under_review" | "approved" | "partially_approved" | "rejected";
  approved_pricing: Record<string, number>;
  approved_services: any[];
  admin_notes: string | null;
  created_at: string;
  mentor?: {
    full_name: string;
    email: string;
    current_employer: string;
    job_title: string;
    years_of_experience: number;
  };
}

export default function AdminAdvancementDeskPage() {
  const { user } = useAuth();
  const [applications, setApplications] = React.useState<AdvancementApplication[]>([]);
  const [filterStatus, setFilterStatus] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [selectedApp, setSelectedApp] = React.useState<AdvancementApplication | null>(null);
  const [actionNotes, setActionNotes] = React.useState<string>("");
  const [isProcessing, setIsProcessing] = React.useState<boolean>(false);
  const [feedbackToast, setFeedbackToast] = React.useState<string | null>(null);

  const loadApplications = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/admin/advancement");
      const data = await res.json();
      if (res.ok && data.applications) {
        setApplications(data.applications);
      }
    } catch (e) {
      console.warn("Could not load advancement applications:", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const handleDecision = async (
    status: "approved" | "partially_approved" | "rejected"
  ) => {
    if (!selectedApp) return;
    try {
      setIsProcessing(true);
      const res = await fetch("/api/admin/advancement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: selectedApp.id,
          status,
          approvedPricing: selectedApp.requested_pricing || {},
          approvedServices: selectedApp.proposed_custom_services || [],
          adminNotes: actionNotes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update application");

      setFeedbackToast(`Application ${status.replace("_", " ")} successfully.`);
      setSelectedApp(null);
      setActionNotes("");
      loadApplications();
    } catch (e: any) {
      alert(e.message || "Failed to process decision");
    } finally {
      setIsProcessing(false);
    }
  };

  const filteredApps = applications.filter((app) => {
    if (filterStatus !== "all" && app.status !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const name = (app.mentor?.full_name || "").toLowerCase();
      const company = (app.mentor?.current_employer || "").toLowerCase();
      return name.includes(q) || company.includes(q) || app.id.includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="rounded-3xl border border-[#e7e7eb] bg-white p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#9333ea]/10 text-[#9333ea] text-xs font-bold uppercase tracking-wider mb-2">
            <Award className="w-3.5 h-3.5" />
            <span>PRD §9.4 • Trust &amp; Safety Review Desk</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#171717] tracking-tight">
            Mentor Advancement &amp; Custom Pricing Applications
          </h1>
          <p className="mt-1 text-xs text-[#66666f] max-w-2xl leading-relaxed">
            Audit milestone qualifications (25 completed sessions, ≥4.5 rating, 100% 48h SLA) and review custom pricing proposals from Tier-1 mentors.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono font-bold text-[#5145cd] bg-[#5145cd]/10 px-3 py-1.5 rounded-xl border border-[#5145cd]/20">
            {applications.filter((a) => a.status === "pending").length} Pending Review
          </span>
        </div>
      </div>

      {feedbackToast && (
        <div className="p-3.5 rounded-xl bg-[#16834a]/10 border border-[#16834a]/20 text-[#16834a] text-xs font-semibold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedbackToast}</span>
          </div>
          <button
            onClick={() => setFeedbackToast(null)}
            className="text-xs font-bold text-[#16834a] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white border border-[#e7e7eb] w-full sm:w-auto overflow-x-auto">
          {["all", "pending", "approved", "partially_approved", "rejected"].map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                filterStatus === st
                  ? "bg-[#5145cd] text-white shadow-2xs"
                  : "text-[#66666f] hover:text-[#171717]"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#66666f] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search mentor or company..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#e7e7eb] bg-white text-xs text-[#171717] focus:border-[#5145cd] focus:outline-none shadow-2xs"
          />
        </div>
      </div>

      {/* Applications List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-[#66666f] bg-white rounded-3xl border border-[#e7e7eb]">
            Loading advancement applications...
          </div>
        ) : filteredApps.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#66666f] bg-white rounded-3xl border border-[#e7e7eb]">
            No advancement applications found for this filter.
          </div>
        ) : (
          filteredApps.map((app) => {
            const hasMilestoneMet =
              app.completed_sessions_count >= 25 && app.average_rating >= 4.5;
            const requestedCount = Object.keys(app.requested_pricing || {}).length;
            const customServicesCount = Array.isArray(app.proposed_custom_services)
              ? app.proposed_custom_services.length
              : 0;

            return (
              <div
                key={app.id}
                className="bg-white rounded-3xl border border-[#e7e7eb] p-6 shadow-xs hover:border-[#5145cd]/30 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-6"
              >
                {/* Left: Mentor Info & Milestone Bar */}
                <div className="space-y-3 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-extrabold text-sm text-[#171717]">
                      {app.mentor?.full_name || "Accredited Mentor"}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#fafafc] border border-[#e7e7eb] text-[11px] font-semibold text-[#66666f]">
                      {app.mentor?.job_title} @ {app.mentor?.current_employer}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#16834a]/10 text-[#16834a] text-[11px] font-bold">
                      {app.mentor?.years_of_experience || 5}+ YoE
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                        app.status === "approved"
                          ? "bg-[#16834a] text-white"
                          : app.status === "partially_approved"
                          ? "bg-[#d97706] text-white"
                          : app.status === "rejected"
                          ? "bg-[#dc2626] text-white"
                          : "bg-[#5145cd] text-white"
                      }`}
                    >
                      {app.status.replace("_", " ")}
                    </span>
                  </div>

                  {/* 4 Verified Metric Badges */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                    <div className="p-2 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                      <span className="text-[10px] text-[#66666f] block">Completed Sessions</span>
                      <span className="font-bold text-[#171717] font-mono">
                        {app.completed_sessions_count} / 25
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                      <span className="text-[10px] text-[#66666f] block">Average Rating</span>
                      <span className="font-bold text-[#16834a] font-mono">
                        ★ {app.average_rating.toFixed(1)} / 5.0
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                      <span className="text-[10px] text-[#66666f] block">Eligible Reviews</span>
                      <span className="font-bold text-[#171717] font-mono">
                        {app.eligible_reviews_count} / 10
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-[#fafafc] border border-[#e7e7eb]">
                      <span className="text-[10px] text-[#66666f] block">Report 48h SLA</span>
                      <span className="font-bold text-[#16834a] font-mono">
                        {app.report_delivery_rate}%
                      </span>
                    </div>
                  </div>

                  {/* Summary of Proposals */}
                  <div className="text-xs text-[#66666f] flex items-center gap-4">
                    <span>
                      <strong className="text-[#171717]">{requestedCount}</strong> Custom Price Overrides
                    </span>
                    <span>•</span>
                    <span>
                      <strong className="text-[#171717]">{customServicesCount}</strong> Bespoke Services Proposed
                    </span>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedApp(app);
                      setActionNotes(app.admin_notes || "");
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-xs font-bold text-[#171717] hover:bg-white hover:border-[#5145cd]/40 transition-colors shadow-2xs"
                  >
                    <span>Inspect Application</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#66666f]" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Review & Decision Inspection Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-[#e7e7eb] max-w-2xl w-full p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-[#e7e7eb]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#5145cd]">
                  Advancement Dossier Audit
                </span>
                <h3 className="text-lg font-extrabold text-[#171717]">
                  {selectedApp.mentor?.full_name} ({selectedApp.mentor?.current_employer})
                </h3>
              </div>
              <button
                onClick={() => setSelectedApp(null)}
                className="p-1 rounded-lg text-[#66666f] hover:text-[#171717] hover:bg-[#fafafc]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-6 space-y-6">
              {/* Requested Custom Prices */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#171717] mb-2">
                  1. Requested Custom Prices
                </h4>
                {Object.keys(selectedApp.requested_pricing || {}).length === 0 ? (
                  <p className="text-xs text-[#66666f] italic">No pricing changes requested.</p>
                ) : (
                  <div className="space-y-2">
                    {Object.entries(selectedApp.requested_pricing).map(([code, paise]) => (
                      <div
                        key={code}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-xs"
                      >
                        <span className="font-mono font-bold text-[#5145cd]">{code}</span>
                        <span className="font-mono font-bold text-[#16834a]">
                          ₹{paise / 100} Proposed
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Proposed Custom Services */}
              <div className="pt-4 border-t border-[#e7e7eb]">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#171717] mb-2">
                  2. Proposed Bespoke Mentorship Services
                </h4>
                {(!selectedApp.proposed_custom_services ||
                  selectedApp.proposed_custom_services.length === 0) ? (
                  <p className="text-xs text-[#66666f] italic">No custom services proposed.</p>
                ) : (
                  <div className="space-y-3">
                    {selectedApp.proposed_custom_services.map((srv, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-[#171717]">{srv.title}</span>
                          <span className="font-mono font-bold text-[#5145cd]">
                            ₹{srv.proposedPricePaise / 100} • {srv.durationMinutes} min
                          </span>
                        </div>
                        <p className="text-[11px] text-[#66666f] leading-relaxed">
                          {srv.deliverableDescription}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Decision Feedback Notes */}
              <div className="pt-4 border-t border-[#e7e7eb]">
                <label className="text-xs font-bold uppercase tracking-wider text-[#171717] block mb-1.5">
                  Reviewer Notes / Rationale (Visible to Mentor)
                </label>
                <textarea
                  rows={3}
                  placeholder="Enter feedback on approved pricing or suggested revisions..."
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#e7e7eb] bg-white text-xs text-[#171717] focus:border-[#5145cd] focus:outline-none resize-none"
                />
              </div>
            </div>

            {/* Decision Actions */}
            <div className="mt-8 pt-4 border-t border-[#e7e7eb] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="px-4 py-2 rounded-xl border border-[#e7e7eb] text-xs font-bold text-[#66666f] hover:text-[#171717]"
              >
                Close
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDecision("rejected")}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-xl bg-[#dc2626]/10 text-[#dc2626] text-xs font-bold hover:bg-[#dc2626]/20 transition-colors"
                >
                  Reject Application
                </button>
                <button
                  type="button"
                  onClick={() => handleDecision("partially_approved")}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-xl bg-[#d97706]/10 text-[#d97706] text-xs font-bold hover:bg-[#d97706]/20 transition-colors"
                >
                  Partial Approval
                </button>
                <button
                  type="button"
                  onClick={() => handleDecision("approved")}
                  disabled={isProcessing}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#16834a] text-white text-xs font-bold hover:bg-[#136e3e] transition-colors shadow-xs"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Full Approval</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
