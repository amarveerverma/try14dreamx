"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  MENTOR_PAYOUT_PERCENT,
  PLATFORM_COMMISSION_PERCENT,
} from "@/config";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Landmark,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  ONBOARDING_STEPS,
  validateOnboardingStep,
  type ApplicationStatusRecord,
  type OnboardingDraftFormState,
  type ServiceApprovalRecord,
  type ServiceAssessmentRecord,
  type StepValidationContext,
  type VerificationEventEntry,
} from "./types";

interface Step10SubmissionProps {
  state: OnboardingDraftFormState;
  validationCtx: StepValidationContext;
  application: ApplicationStatusRecord | null;
  mentorVerificationStatus: string;
  serviceApprovals: ServiceApprovalRecord[];
  assessments: ServiceAssessmentRecord[];
  verificationEvents: VerificationEventEntry[];
  onChange: (patch: Partial<OnboardingDraftFormState>) => void;
  onJumpToStep: (stepId: number) => void;
  onSubmitOnboarding: () => Promise<void>;
  onRefreshStatus: () => Promise<void>;
  submitting: boolean;
  submitError: string | null;
  submitSuccessAppId: string | null;
  isOnboarded: boolean;
}

export function Step10Submission({
  state,
  validationCtx,
  application,
  mentorVerificationStatus,
  serviceApprovals,
  assessments,
  verificationEvents,
  onChange,
  onJumpToStep,
  onSubmitOnboarding,
  onRefreshStatus,
  submitting,
  submitError,
  submitSuccessAppId,
  isOnboarded,
}: Step10SubmissionProps) {
  const [refreshing, setRefreshing] = React.useState(false);

  // Evaluate mandatory Steps 1..8 cleanly
  const checklist = ONBOARDING_STEPS.filter((s) => s.id < 10).map((s) => {
    const err = validateOnboardingStep(s.id, state, validationCtx);
    return {
      stepId: s.id,
      title: s.title,
      mandatory: s.mandatory,
      error: err,
      ready: !err,
    };
  });

  const missingMandatory = checklist.filter((c) => c.mandatory && !c.ready);
  const step10Err = validateOnboardingStep(10, state, validationCtx);

  const qualifiedCount = state.selectedServices.filter((code) => {
    const approval = serviceApprovals.find((a) => a.service_code === code);
    const assess = assessments.find((a) => a.service_code === code);
    return (
      approval?.status === "approved" ||
      assess?.status === "passed" ||
      assess?.status === "approved"
    );
  }).length;

  const activeApprovedCount = serviceApprovals.filter(
    (a) => a.status === "approved" && a.active_for_bookings
  ).length;

  const effectiveStatus =
    application?.status || mentorVerificationStatus || "not_submitted";
  const hasSubmitted = Boolean(
    submitSuccessAppId || application?.submitted_at || isOnboarded
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#e7e7eb]">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6b4c3b] bg-[#f6f1ed] px-2.5 py-0.5 rounded-full">
            Step 10 of 10 • Review &amp; Activation
          </span>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#171717] mt-2">
            Submission and Activation Status
          </h2>
          <p className="text-xs sm:text-sm text-[#66666f] mt-1">
            Audit your dossier readiness, configure nodal payout rails, submit your application, and track Trust Desk activation status.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2 text-xs font-bold text-[#171717] hover:bg-zinc-100 self-start"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#5145cd] ${refreshing ? "animate-spin" : ""}`}
          />
          <span>Refresh Live Status</span>
        </button>
      </div>

      {/* Live Application Confirmation Banner (Once Submitted) */}
      {hasSubmitted && (
        <div
          className={`rounded-2xl border p-5 space-y-3 ${
            effectiveStatus === "approved"
              ? "border-emerald-200 bg-emerald-50/70"
              : effectiveStatus === "rejected"
              ? "border-rose-200 bg-rose-50"
              : "border-indigo-200 bg-indigo-50/50"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-sm font-extrabold text-[#0F172A]">
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6 text-[#10B981] shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <motion.circle
                  cx="12"
                  cy="12"
                  r="10"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, ease: "easeOut" }}
                />
                <motion.path
                  d="M8.5 12.5 L11 15 L15.8 9.5"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.35, delay: 0.2, ease: "easeOut" }}
                />
              </svg>
              <span>
                Mentor Onboarding Submitted
                {submitSuccessAppId ? ` (${submitSuccessAppId})` : ""}
              </span>
            </div>
            <span className="rounded-full bg-white border border-[#e7e7eb] px-3 py-1 text-xs font-bold uppercase text-[#171717]">
              Status: {effectiveStatus.replace(/_/g, " ")}
            </span>
          </div>

          <p className="text-xs text-[#474554] leading-relaxed">
            {effectiveStatus === "approved"
              ? "Your employer pedigree verification is approved! Complete AI Qualification for each pending service in Step 7 or inside your Mentor Console to begin receiving student bookings."
              : "Your application and verification artifacts are queued for Trust Desk manual review. Your public profile remains hidden until pedigree verification, at least one AI-qualified service, and weekly availability are all active."}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/mentor"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145cd] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#4035b3]"
            >
              <span>Enter Mentor Console</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => onJumpToStep(7)}
              className="rounded-xl border border-[#e7e7eb] bg-white px-4 py-2.5 text-xs font-bold text-[#171717] hover:bg-zinc-100"
            >
              Complete Service Qualifications
            </button>
          </div>
        </div>
      )}

      {/* 4 Readiness Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rounded-2xl border border-[#e7e7eb] bg-[#fafafc] p-4">
          <div className="text-[11px] font-bold text-[#66666f]">
            Verification Status
          </div>
          <div className="mt-1 text-sm font-extrabold text-[#171717] capitalize">
            {effectiveStatus.replace(/_/g, " ")}
          </div>
          <div className="mt-0.5 text-[11px] text-[#66666f]">
            {state.verificationTrack === "employed"
              ? validationCtx.workEmailVerified
                ? "Work OTP Verified"
                : "OTP Pending"
              : "Documentary Track"}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e7e7eb] bg-[#fafafc] p-4">
          <div className="text-[11px] font-bold text-[#66666f]">
            AI Qualification
          </div>
          <div className="mt-1 text-sm font-extrabold text-[#171717]">
            {qualifiedCount} / {state.selectedServices.length} Passed
          </div>
          <div className="mt-0.5 text-[11px] text-[#66666f]">
            Required per offered service
          </div>
        </div>

        <div className="rounded-2xl border border-[#e7e7eb] bg-[#fafafc] p-4">
          <div className="text-[11px] font-bold text-[#66666f]">
            Service Approvals
          </div>
          <div className="mt-1 text-sm font-extrabold text-[#171717]">
            {activeApprovedCount} Live on Profile
          </div>
          <div className="mt-0.5 text-[11px] text-[#66666f]">
            4-pillar publication gate enforced
          </div>
        </div>

        <div className="rounded-2xl border border-[#e7e7eb] bg-[#fafafc] p-4">
          <div className="text-[11px] font-bold text-[#66666f]">
            Profile Readiness
          </div>
          <div className="mt-1 text-sm font-extrabold text-[#171717]">
            {missingMandatory.length === 0 ? "Ready to Submit" : `${missingMandatory.length} Item(s) Due`}
          </div>
          <div className="mt-0.5 text-[11px] text-[#66666f]">
            {state.availabilitySlots.length} availability slot(s)
          </div>
        </div>
      </div>

      {/* Onboarding Requirement Checklist */}
      <div className="rounded-2xl border border-[#e7e7eb] bg-white p-5 space-y-3">
        <h3 className="text-sm font-extrabold text-[#171717]">
          Requirement Checklist Across Steps 1–9
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {checklist.map((item) => (
            <button
              key={item.stepId}
              type="button"
              onClick={() => onJumpToStep(item.stepId)}
              className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                item.ready
                  ? "border-emerald-200 bg-emerald-50/40"
                  : item.mandatory
                  ? "border-amber-200 bg-amber-50/50"
                  : "border-[#e7e7eb] bg-[#fafafc]"
              }`}
            >
              <div className="flex items-start gap-2">
                {item.ready ? (
                  <CheckCircle2 className="h-4 w-4 text-[#16834a] shrink-0 mt-0.5" />
                ) : item.mandatory ? (
                  <XCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                ) : (
                  <Clock className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold text-[#171717]">
                    {item.stepId}. {item.title}
                  </div>
                  <div className="text-[11px] text-[#66666f]">
                    {item.error || (item.ready ? "Complete" : "Optional")}
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-bold text-[#5145cd] shrink-0">
                Open &rarr;
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Nodal Payout Rails & 48h SLA Acceptance */}
      <div className="rounded-2xl border border-[#e7e7eb] bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Landmark className="h-4 w-4 text-[#5145cd]" />
          <h3 className="text-sm font-extrabold text-[#171717]">
            Nodal Escrow Payout Configuration &amp; SLA Agreement *
          </h3>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => onChange({ payoutMethod: "upi" })}
            className={`flex-1 rounded-xl border py-2.5 text-xs font-bold ${
              state.payoutMethod === "upi"
                ? "border-[#5145cd] bg-[#5145cd] text-white"
                : "border-[#e7e7eb] bg-[#fafafc] text-[#171717]"
            }`}
          >
            UPI VPA (Instant Nodal)
          </button>
          <button
            type="button"
            onClick={() => onChange({ payoutMethod: "bank" })}
            className={`flex-1 rounded-xl border py-2.5 text-xs font-bold ${
              state.payoutMethod === "bank"
                ? "border-[#5145cd] bg-[#5145cd] text-white"
                : "border-[#e7e7eb] bg-[#fafafc] text-[#171717]"
            }`}
          >
            Bank Account (IMPS / NEFT)
          </button>
        </div>

        {state.payoutMethod === "upi" ? (
          <div>
            <label className="block text-xs font-bold text-[#171717] mb-1">
              Verified UPI ID *
            </label>
            <input
              type="text"
              value={state.upiId}
              onChange={(e) => onChange({ upiId: e.target.value })}
              placeholder="yourname@okhdfcbank"
              className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2.5 text-sm font-mono"
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#171717] mb-1">
                Bank Account Number *
              </label>
              <input
                type="text"
                value={state.accountNumber}
                onChange={(e) => onChange({ accountNumber: e.target.value })}
                placeholder="Account Number"
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#171717] mb-1">
                IFSC Code *
              </label>
              <input
                type="text"
                value={state.ifscCode}
                onChange={(e) =>
                  onChange({ ifscCode: e.target.value.toUpperCase() })
                }
                placeholder="HDFC0001234"
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
          </div>
        )}

        <label className="flex items-start gap-3 rounded-xl border border-[#e7e7eb] bg-[#fafafc] p-3.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={state.acceptedSlaTerms}
            onChange={(e) => onChange({ acceptedSlaTerms: e.target.checked })}
            className="mt-0.5"
          />
          <span>
            I confirm my professional dossier is truthful, commit to delivering structured session reports within{" "}
            <strong>48 hours</strong> of session completion, and agree to DreamX&apos;s{" "}
            <strong>{PLATFORM_COMMISSION_PERCENT}% commission</strong> ({MENTOR_PAYOUT_PERCENT}% net mentor payout on approved list prices).
          </span>
        </label>
      </div>

      {submitError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Submit Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="text-xs text-[#66666f] flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-[#16834a]" />
          <span>
            {step10Err || (missingMandatory.length > 0 ? missingMandatory[0].error : "All required onboarding data validated.")}
          </span>
        </div>

        <button
          type="button"
          disabled={
            submitting || missingMandatory.length > 0 || Boolean(step10Err)
          }
          onClick={() => void onSubmitOnboarding()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#16834a] px-6 py-3 text-xs font-extrabold text-white hover:bg-[#136c3d] disabled:opacity-50"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Submitting Mentor Application...</span>
            </>
          ) : hasSubmitted ? (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>Resubmit / Update Dossier</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>Submit Mentor Onboarding</span>
            </>
          )}
        </button>
      </div>

      {/* Audit Log Footer */}
      {verificationEvents.length > 0 && (
        <div className="rounded-2xl border border-[#e7e7eb] bg-[#fafafc] p-4 space-y-2 text-xs">
          <div className="font-bold text-[#171717]">Recent Activation Events</div>
          {verificationEvents.slice(0, 4).map((ev) => (
            <div key={ev.id} className="text-[11px] text-[#474554]">
              &bull; <strong>{ev.event_type.replace(/_/g, " ")}</strong>:{" "}
              {ev.notes || ev.new_status || ""} (
              {new Date(ev.created_at).toLocaleDateString("en-IN")})
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
