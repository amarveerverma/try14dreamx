"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  XCircle,
  Search,
  DollarSign,
  Briefcase,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { calculateApprovedCommercialSplit } from "@/config";
import { MotionCard, MotionTabs, ShimmerSkeleton } from "@/components/ui/motion";

interface PricingRequestRow {
  id: string;
  service_code: string;
  requested_price_paise: number;
  approved_price_paise: number | null;
  status: string;
  reviewer_notes: string | null;
}

interface CustomProposalRow {
  id: string;
  title: string;
  category: string;
  duration_minutes: number;
  proposed_price_paise: number;
  approved_price_paise: number | null;
  deliverable_spec: string;
  status: string;
  reviewer_notes: string | null;
}

interface AdvancementEventRow {
  id: string;
  event_type: string;
  actor_role: string;
  notes: string | null;
  created_at: string;
}

interface AdvancementApplication {
  id: string;
  mentor_id: string;
  completed_sessions_count: number;
  average_rating: number;
  eligible_reviews_count: number;
  report_delivery_rate: number;
  justification_notes: string | null;
  status: string;
  admin_notes: string | null;
  created_at: string;
  mentor: {
    full_name: string;
    email: string;
    account_status: string;
    current_employer: string;
    job_title: string;
    years_of_experience: number;
    advancement_status: string;
  };
  pricing_requests: PricingRequestRow[];
  custom_proposals: CustomProposalRow[];
  events: AdvancementEventRow[];
}

function formatINR(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

export default function AdminAdvancementDeskPage() {
  const [applications, setApplications] = React.useState<
    AdvancementApplication[]
  >([]);
  const [filterStatus, setFilterStatus] = React.useState("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [actionNotes, setActionNotes] = React.useState("");
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [toast, setToast] = React.useState<{
    text: string;
    tone: "success" | "error";
  } | null>(null);

  // Per-item granular decisions (Partial Approval State)
  const [pricingDecisionMap, setPricingDecisionMap] = React.useState<
    Record<
      string,
      { decision: "approved" | "rejected"; rupees: string; notes: string }
    >
  >({});
  const [proposalDecisionMap, setProposalDecisionMap] = React.useState<
    Record<
      string,
      { decision: "approved" | "rejected"; rupees: string; notes: string }
    >
  >({});

  const loadApplications = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/admin/advancement");
      const data = await res.json();
      if (res.ok && data.applications) {
        setApplications(data.applications);
        if (!selectedId && data.applications.length > 0) {
          setSelectedId(data.applications[0].id);
        }
      } else {
        setToast({
          text: data.error || "Failed to load advancement applications.",
          tone: "error",
        });
      }
    } catch {
      setToast({
        text: "Network error loading advancement applications.",
        tone: "error",
      });
    } finally {
      setIsLoading(false);
    }
  }, [selectedId]);

  React.useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const selectedApp = React.useMemo(
    () => applications.find((a) => a.id === selectedId) || null,
    [applications, selectedId]
  );

  // Sync per-item decision inputs whenever selectedApp changes
  React.useEffect(() => {
    if (!selectedApp) return;
    setActionNotes(selectedApp.admin_notes || "");

    const pMap: Record<
      string,
      { decision: "approved" | "rejected"; rupees: string; notes: string }
    > = {};
    for (const r of selectedApp.pricing_requests || []) {
      pMap[r.id] = {
        decision: r.status === "rejected" ? "rejected" : "approved",
        rupees: String(
          Math.round((r.approved_price_paise || r.requested_price_paise) / 100)
        ),
        notes: r.reviewer_notes || "",
      };
    }
    setPricingDecisionMap(pMap);

    const cMap: Record<
      string,
      { decision: "approved" | "rejected"; rupees: string; notes: string }
    > = {};
    for (const p of selectedApp.custom_proposals || []) {
      cMap[p.id] = {
        decision: p.status === "rejected" ? "rejected" : "approved",
        rupees: String(
          Math.round((p.approved_price_paise || p.proposed_price_paise) / 100)
        ),
        notes: p.reviewer_notes || "",
      };
    }
    setProposalDecisionMap(cMap);
  }, [selectedApp]);

  const filteredApps = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((a) => {
      const matchesStatus =
        filterStatus === "all" || a.status === filterStatus;
      const matchesQuery =
        !q ||
        a.mentor.full_name.toLowerCase().includes(q) ||
        a.mentor.email.toLowerCase().includes(q) ||
        a.mentor.current_employer.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [applications, filterStatus, searchQuery]);

  const submitGranularReview = async (
    forcedOverallStatus?: "approved" | "rejected"
  ) => {
    if (!selectedApp) return;
    setIsProcessing(true);
    setToast(null);
    try {
      const pricingDecisions = (selectedApp.pricing_requests || []).map((r) => {
        const state = pricingDecisionMap[r.id];
        const decision = forcedOverallStatus || state?.decision || "approved";
        const rupeesNum = Number(state?.rupees);
        return {
          requestId: r.id,
          serviceCode: r.service_code,
          decision,
          approvedPricePaise:
            Number.isFinite(rupeesNum) && rupeesNum > 0
              ? Math.round(rupeesNum * 100)
              : r.requested_price_paise,
          notes: state?.notes?.trim() || undefined,
        };
      });

      const proposalDecisions = (selectedApp.custom_proposals || []).map(
        (p) => {
          const state = proposalDecisionMap[p.id];
          const decision = forcedOverallStatus || state?.decision || "approved";
          const rupeesNum = Number(state?.rupees);
          return {
            proposalId: p.id,
            decision,
            approvedPricePaise:
              Number.isFinite(rupeesNum) && rupeesNum > 0
                ? Math.round(rupeesNum * 100)
                : p.proposed_price_paise,
            notes: state?.notes?.trim() || undefined,
          };
        }
      );

      const res = await fetch("/api/admin/advancement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: selectedApp.id,
          pricingDecisions,
          proposalDecisions,
          overallStatus: forcedOverallStatus,
          adminNotes: actionNotes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setToast({
          text: data.error || "Failed to record decision.",
          tone: "error",
        });
        return;
      }

      setToast({
        text: `Application updated to "${data.result?.status || "reviewed"}".`,
        tone: "success",
      });
      await loadApplications();
    } catch {
      setToast({
        text: "Network error saving review decision.",
        tone: "error",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <MotionCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#6366F1]">
            <Award className="h-4 w-4" />
            <span>Trust & Advancement Committee</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-[#0F172A]">
            Level-2 Advancement & Partial Approval Desk
          </h1>
          <p className="mt-0.5 text-xs text-[#475569]">
            Review 25-session mentors applying for custom prices and bespoke services. Approve or reject individual line items independently.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <Link
            href="/admin/trust-ai"
            className="tactile inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-[#4F46E5] hover:bg-indigo-100"
          >
            AI Mentor Analyst →
          </Link>
          <button
            type="button"
            onClick={() => void loadApplications()}
            className="tactile tactile-target inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F9F9FB] px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#EEF2FF] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh Queue</span>
          </button>
        </div>
      </MotionCard>

      {toast && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3.5 text-xs font-medium ${
            toast.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {toast.tone === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by mentor name, email, or employer..."
            className="w-full rounded-lg border border-[#e7e7eb] bg-white pl-8 pr-3 py-2 text-xs text-[#171717]"
          />
        </div>

        <MotionTabs
          layoutId="admin-advancement-filters"
          size="sm"
          value={filterStatus}
          onChange={(st) => setFilterStatus(st)}
          items={["all", "pending", "partially_approved", "approved", "rejected"].map((st) => ({
            id: st,
            label: st.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          }))}
        />
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List */}
        <MotionCard className="lg:col-span-4 p-4 space-y-2.5 h-fit">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
            Applications ({filteredApps.length})
          </h2>

          {isLoading ? (
            <div className="space-y-2.5 py-2">
              <ShimmerSkeleton className="h-16 w-full" />
              <ShimmerSkeleton className="h-16 w-full" />
              <ShimmerSkeleton className="h-16 w-full" />
            </div>
          ) : filteredApps.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#475569]">
              No matching advancement applications found.
            </div>
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {filteredApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSelectedId(app.id)}
                  className={`tactile w-full text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    app.id === selectedApp?.id
                      ? "border-[#6366F1] bg-[#EEF2FF]/70"
                      : "border-[#E2E8F0] bg-[#F9F9FB] hover:bg-[#6366F1]/[0.04]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#171717] truncate">
                      {app.mentor.full_name}
                    </span>
                    <span className="rounded-full bg-white border border-[#e7e7eb] px-2 py-0.5 text-[10px] font-semibold capitalize">
                      {app.status.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#66666f] truncate">
                    {app.mentor.job_title} @ {app.mentor.current_employer}
                  </div>
                  <div className="mt-1.5 flex items-center gap-3 text-[11px] font-medium text-[#171717]">
                    <span>{app.completed_sessions_count} sessions</span>
                    <span>★ {app.average_rating.toFixed(1)}</span>
                    <span>{app.report_delivery_rate}% SLA</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </MotionCard>

        {/* Right Detail Panel */}
        <div className="lg:col-span-8">
          {!selectedApp ? (
            <div className="rounded-xl bg-white border border-[#e7e7eb] p-12 text-center text-xs text-[#66666f]">
              Select an advancement application to inspect itemized pricing requests and custom service proposals.
            </div>
          ) : (
            <div className="rounded-xl bg-white border border-[#e7e7eb] p-5 sm:p-6 space-y-6">
              {/* Mentor Summary */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e7e7eb]">
                <div>
                  <h2 className="text-lg font-bold text-[#171717]">
                    {selectedApp.mentor.full_name}
                  </h2>
                  <p className="text-xs text-[#66666f]">
                    {selectedApp.mentor.job_title} @{" "}
                    {selectedApp.mentor.current_employer} •{" "}
                    {selectedApp.mentor.years_of_experience} YoE •{" "}
                    {selectedApp.mentor.email}
                  </p>
                </div>
                <span className="self-start rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-[#5145cd] capitalize">
                  {selectedApp.status.replace(/_/g, " ")}
                </span>
              </div>

              {/* Recorded Snapshot Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3">
                  <div className="text-[#66666f]">Sessions</div>
                  <div className="text-base font-bold text-[#171717]">
                    {selectedApp.completed_sessions_count}
                  </div>
                </div>
                <div className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3">
                  <div className="text-[#66666f]">Avg Rating</div>
                  <div className="text-base font-bold text-[#171717]">
                    {selectedApp.average_rating.toFixed(2)} (
                    {selectedApp.eligible_reviews_count})
                  </div>
                </div>
                <div className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3">
                  <div className="text-[#66666f]">48h Report SLA</div>
                  <div className="text-base font-bold text-[#171717]">
                    {selectedApp.report_delivery_rate}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3">
                  <div className="text-[#66666f]">Standing</div>
                  <div className="text-base font-bold text-[#171717] capitalize">
                    {selectedApp.mentor.account_status}
                  </div>
                </div>
              </div>

              {selectedApp.justification_notes && (
                <div className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3.5 text-xs">
                  <div className="font-bold text-[#171717] mb-1">
                    Mentor Justification Notes
                  </div>
                  <p className="text-[#66666f]">
                    {selectedApp.justification_notes}
                  </p>
                </div>
              )}

              {/* Granular Itemized Custom Pricing Requests */}
              {selectedApp.pricing_requests.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#66666f] flex items-center gap-1.5">
                    <DollarSign className="h-3.5 w-3.5 text-[#5145cd]" />
                    <span>
                      Custom Pricing Line Items ({selectedApp.pricing_requests.length})
                    </span>
                  </h3>
                  <div className="space-y-2.5">
                    {selectedApp.pricing_requests.map((req) => {
                      const state = pricingDecisionMap[req.id] || {
                        decision: "approved",
                        rupees: String(Math.round(req.requested_price_paise / 100)),
                        notes: "",
                      };
                      const split = calculateApprovedCommercialSplit(
                        Math.round((Number(state.rupees) || 0) * 100)
                      );

                      return (
                        <div
                          key={req.id}
                          className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3.5 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-bold text-[#171717]">
                              {req.service_code} • Requested:{" "}
                              {formatINR(req.requested_price_paise)}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setPricingDecisionMap((prev) => ({
                                    ...prev,
                                    [req.id]: { ...state, decision: "approved" },
                                  }))
                                }
                                className={`rounded-md px-2.5 py-1 text-xs font-semibold border ${
                                  state.decision === "approved"
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : "bg-white text-[#66666f] border-[#e7e7eb]"
                                }`}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPricingDecisionMap((prev) => ({
                                    ...prev,
                                    [req.id]: { ...state, decision: "rejected" },
                                  }))
                                }
                                className={`rounded-md px-2.5 py-1 text-xs font-semibold border ${
                                  state.decision === "rejected"
                                    ? "bg-rose-600 text-white border-rose-600"
                                    : "bg-white text-[#66666f] border-[#e7e7eb]"
                                }`}
                              >
                                Reject
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[11px] text-[#66666f] mb-1">
                                Approved Rate (₹)
                              </label>
                              <input
                                type="number"
                                disabled={state.decision === "rejected"}
                                value={state.rupees}
                                onChange={(e) =>
                                  setPricingDecisionMap((prev) => ({
                                    ...prev,
                                    [req.id]: {
                                      ...state,
                                      rupees: e.target.value,
                                    },
                                  }))
                                }
                                className="w-full rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-1.5 text-xs disabled:opacity-50"
                              />
                              <div className="mt-0.5 text-[10px] text-emerald-700">
                                80% Net: {formatINR(split.mentorNetPaise)}
                              </div>
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] text-[#66666f] mb-1">
                                Item Note (visible to mentor)
                              </label>
                              <input
                                type="text"
                                placeholder="Reason for approval, counter-rate, or rejection..."
                                value={state.notes}
                                onChange={(e) =>
                                  setPricingDecisionMap((prev) => ({
                                    ...prev,
                                    [req.id]: {
                                      ...state,
                                      notes: e.target.value,
                                    },
                                  }))
                                }
                                className="w-full rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Granular Itemized Custom Service Proposals */}
              {selectedApp.custom_proposals.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#66666f] flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-[#5145cd]" />
                    <span>
                      Custom Service Proposals ({selectedApp.custom_proposals.length})
                    </span>
                  </h3>
                  <div className="space-y-2.5">
                    {selectedApp.custom_proposals.map((prop) => {
                      const state = proposalDecisionMap[prop.id] || {
                        decision: "approved",
                        rupees: String(Math.round(prop.proposed_price_paise / 100)),
                        notes: "",
                      };
                      const split = calculateApprovedCommercialSplit(
                        Math.round((Number(state.rupees) || 0) * 100)
                      );

                      return (
                        <div
                          key={prop.id}
                          className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3.5 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-[#171717]">
                                {prop.title} • {prop.category} •{" "}
                                {prop.duration_minutes}m
                              </div>
                              <div className="text-[11px] text-[#66666f]">
                                Deliverable: {prop.deliverable_spec}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setProposalDecisionMap((prev) => ({
                                    ...prev,
                                    [prop.id]: { ...state, decision: "approved" },
                                  }))
                                }
                                className={`rounded-md px-2.5 py-1 text-xs font-semibold border ${
                                  state.decision === "approved"
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : "bg-white text-[#66666f] border-[#e7e7eb]"
                                }`}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setProposalDecisionMap((prev) => ({
                                    ...prev,
                                    [prop.id]: { ...state, decision: "rejected" },
                                  }))
                                }
                                className={`rounded-md px-2.5 py-1 text-xs font-semibold border ${
                                  state.decision === "rejected"
                                    ? "bg-rose-600 text-white border-rose-600"
                                    : "bg-white text-[#66666f] border-[#e7e7eb]"
                                }`}
                              >
                                Reject
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[11px] text-[#66666f] mb-1">
                                Approved Price (₹)
                              </label>
                              <input
                                type="number"
                                disabled={state.decision === "rejected"}
                                value={state.rupees}
                                onChange={(e) =>
                                  setProposalDecisionMap((prev) => ({
                                    ...prev,
                                    [prop.id]: {
                                      ...state,
                                      rupees: e.target.value,
                                    },
                                  }))
                                }
                                className="w-full rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-1.5 text-xs disabled:opacity-50"
                              />
                              <div className="mt-0.5 text-[10px] text-emerald-700">
                                80% Net: {formatINR(split.mentorNetPaise)}
                              </div>
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] text-[#66666f] mb-1">
                                Proposal Review Note
                              </label>
                              <input
                                type="text"
                                placeholder="Scope/pricing review comment..."
                                value={state.notes}
                                onChange={(e) =>
                                  setProposalDecisionMap((prev) => ({
                                    ...prev,
                                    [prop.id]: {
                                      ...state,
                                      notes: e.target.value,
                                    },
                                  }))
                                }
                                className="w-full rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Overall Admin Notes & Commit Buttons */}
              <div className="space-y-3 pt-3 border-t border-[#e7e7eb]">
                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1">
                    Overall Committee Decision Summary
                  </label>
                  <textarea
                    rows={2}
                    value={actionNotes}
                    onChange={(e) => setActionNotes(e.target.value)}
                    placeholder="Summary note recorded on the mentor application..."
                    className="w-full rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-2.5 text-xs text-[#171717]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void submitGranularReview("rejected")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Reject All</span>
                  </button>

                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void submitGranularReview()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#5145cd] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4035b3] disabled:opacity-50"
                  >
                    {isProcessing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    <span>Save Itemized Decisions (Partial / Full)</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
