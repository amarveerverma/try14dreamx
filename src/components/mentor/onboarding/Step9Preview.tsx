"use client";

import * as React from "react";
import {
  CANONICAL_SERVICES,
  MENTOR_PAYOUT_PERCENT,
  calculateApprovedCommercialSplit,
} from "@/config";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  Lock,
  MapPin,
  ShieldCheck,
  User,
} from "lucide-react";
import type {
  OnboardingDraftFormState,
  ServiceApprovalRecord,
} from "./types";

interface Step9PreviewProps {
  state: OnboardingDraftFormState;
  approvals: ServiceApprovalRecord[];
  mentorVerificationStatus: string;
  workEmailVerified: boolean;
}

const WEEKDAY_NAMES = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
];

export function Step9Preview({
  state,
  approvals,
  mentorVerificationStatus,
  workEmailVerified,
}: Step9PreviewProps) {
  const isPedigreeApproved = mentorVerificationStatus === "approved";

  const approvedServices = state.selectedServices.filter((code) => {
    const rec = approvals.find((a) => a.service_code === code);
    return (
      rec?.status === "approved" &&
      (isPedigreeApproved || Boolean(rec?.active_for_bookings))
    );
  });

  const pendingServices = state.selectedServices.filter(
    (code) => !approvedServices.includes(code)
  );

  const initials = (state.fullName || "DX")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#e7e7eb]">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6b4c3b] bg-[#f6f1ed] px-2.5 py-0.5 rounded-full">
          Step 9 of 10 • Candidate-Facing Simulation
        </span>
        <h2 className="text-2xl font-extrabold tracking-tight text-[#171717] mt-2">
          Profile Preview
        </h2>
        <p className="text-xs sm:text-sm text-[#66666f] mt-1">
          Preview how candidates will see your saved profile once verification, AI service qualification, and availability publication gates are satisfied.
        </p>
      </div>

      {/* Honest Preview Disclaimer Banner */}
      <div className="rounded-2xl border border-[#e7e7eb] bg-[#f6f1ed]/70 p-4 text-xs text-[#6b4c3b] flex items-start gap-2.5">
        <Lock className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <strong>Authentic Data Preview:</strong> Only verified credentials and qualified services show as active. Unapproved services are hidden from public candidate booking until Step 6 &amp; Step 7 pass.
        </div>
      </div>

      {/* Public Profile Card Preview */}
      <div className="rounded-3xl border border-[#e7e7eb] bg-white p-6 sm:p-8 shadow-xs space-y-7">
        {/* Identity Hero */}
        <div className="flex flex-col sm:flex-row sm:items-start gap-5">
          <div className="h-24 w-24 rounded-2xl border border-[#e7e7eb] bg-[#fafafc] flex items-center justify-center overflow-hidden shrink-0">
            {state.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={state.photoUrl}
                alt={state.fullName || "Mentor preview"}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-xl font-extrabold text-[#5145cd] flex items-center gap-1">
                {state.fullName ? initials : <User className="h-7 w-7" />}
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xl sm:text-2xl font-extrabold text-[#171717]">
                {state.fullName || "Unnamed Mentor"}
              </h3>
              {isPedigreeApproved ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-[#16834a]">
                  <ShieldCheck className="h-3.5 w-3.5" /> Pedigree Verified
                </span>
              ) : workEmailVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-[#5145cd]">
                  <ShieldCheck className="h-3.5 w-3.5" /> Work Email Verified (Awaiting Final Review)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  <Clock className="h-3.5 w-3.5" /> Verification Pending
                </span>
              )}
              <span className="rounded-full bg-[#fafafc] border border-[#e7e7eb] px-2.5 py-0.5 text-[11px] font-bold text-[#171717]">
                {state.yearsOfExperience} YoE
              </span>
            </div>

            <p className="text-sm font-semibold text-[#5145cd]">
              {state.headline || "Add your mentoring headline in Step 1"}
            </p>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#66666f]">
              {state.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {state.location}
                </span>
              )}
              {state.languages.length > 0 && (
                <span>Speaks: {state.languages.join(", ")}</span>
              )}
              {state.linkedinUrl && (
                <a
                  href={state.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#5145cd] hover:underline font-medium"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> LinkedIn
                </a>
              )}
              {state.portfolioUrl && (
                <a
                  href={state.portfolioUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#5145cd] hover:underline font-medium"
                >
                  <Globe className="h-3.5 w-3.5" /> Portfolio
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Bio */}
        <div className="space-y-1.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#66666f]">
            About &amp; Mentoring Style
          </h4>
          <p className="text-sm text-[#171717] leading-relaxed whitespace-pre-wrap">
            {state.bio || "Your professional introduction will appear here."}
          </p>
        </div>

        {/* Expertise & Skills */}
        {(state.selectedDomains.length > 0 || state.skills.length > 0) && (
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#66666f]">
              Expertise, Skills &amp; Career Goals
            </h4>
            {state.specialization && (
              <div className="text-xs font-semibold text-[#6b4c3b]">
                Specialization: {state.specialization}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {state.selectedDomains.map((d) => (
                <span
                  key={d}
                  className="rounded-lg bg-[#5145cd]/8 border border-[#5145cd]/20 px-2.5 py-1 text-xs font-semibold text-[#5145cd]"
                >
                  {d}
                </span>
              ))}
              {state.skills.map((s) => (
                <span
                  key={s}
                  className="rounded-lg bg-[#fafafc] border border-[#e7e7eb] px-2.5 py-1 text-xs font-medium text-[#171717]"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Experience & Education */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#e7e7eb]">
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#66666f] flex items-center gap-1.5">
              <Briefcase className="h-3.5 w-3.5 text-[#5145cd]" /> Work History
            </h4>
            {state.workExperiences.length === 0 ? (
              <p className="text-xs text-[#66666f]">No experience added yet.</p>
            ) : (
              <div className="space-y-2">
                {state.workExperiences.map((w, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-[#fafafc] border border-[#e7e7eb] p-3 text-xs"
                  >
                    <div className="font-bold text-[#171717]">
                      {w.role_title} @ {w.company_name}
                    </div>
                    <div className="text-[11px] font-mono text-[#66666f]">
                      {w.start_date} &rarr; {w.is_current ? "Present" : w.end_date || ""}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#66666f] flex items-center gap-1.5">
              <GraduationCap className="h-3.5 w-3.5 text-[#6b4c3b]" /> Education
            </h4>
            {state.educationList.length === 0 ? (
              <p className="text-xs text-[#66666f]">No education listed.</p>
            ) : (
              <div className="space-y-2">
                {state.educationList.map((e, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-[#fafafc] border border-[#e7e7eb] p-3 text-xs"
                  >
                    <div className="font-bold text-[#171717]">
                      {e.degree}
                      {e.field_of_study ? ` • ${e.field_of_study}` : ""}
                    </div>
                    <div className="text-[11px] text-[#66666f]">
                      {e.institution_name}
                      {e.graduation_date ? ` (${e.graduation_date})` : ""}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Approved Services ONLY vs Pending Services */}
        <div className="space-y-3 pt-2 border-t border-[#e7e7eb]">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#66666f]">
            Approved &amp; Bookable Services ({approvedServices.length})
          </h4>
          {approvedServices.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#e7e7eb] bg-[#fafafc] p-4 text-xs text-[#66666f]">
              No services are active for public candidate booking yet. Complete Step 6 verification and pass Step 7 AI qualification to activate booking buttons.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {approvedServices.map((code) => {
                const svc = CANONICAL_SERVICES[code];
                const split = calculateApprovedCommercialSplit(svc.listPricePaise);
                return (
                  <div
                    key={code}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#171717]">
                        {svc.mvpDisplayTitle}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#16834a]">
                        <CheckCircle2 className="h-3 w-3" /> Active
                      </span>
                    </div>
                    <div className="text-[11px] text-[#66666f]">
                      ₹{Math.round(split.listPricePaise / 100)} list (₹
                      {Math.round(split.mentorNetPaise / 100)} at{" "}
                      {MENTOR_PAYOUT_PERCENT}% net) • {svc.durationMinutes} min
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {pendingServices.length > 0 && (
            <div className="rounded-xl border border-[#e7e7eb] bg-[#fafafc] p-3.5 text-xs space-y-1.5">
              <div className="font-bold text-[#66666f]">
                Pending Qualification / Verification Review (Hidden from Candidates):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pendingServices.map((code) => {
                  const rec = approvals.find((a) => a.service_code === code);
                  const suffix =
                    rec?.status === "approved"
                      ? "AI Qualified • Awaiting Verification"
                      : rec?.status === "in_review"
                      ? "In Desk Review"
                      : "Qualification Pending";
                  return (
                    <span
                      key={code}
                      className="rounded-lg bg-white border border-[#e7e7eb] px-2.5 py-1 text-[11px] font-semibold text-[#66666f]"
                    >
                      {code} • {CANONICAL_SERVICES[code].mvpDisplayTitle} ({suffix})
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Availability Preview */}
        <div className="space-y-2 pt-2 border-t border-[#e7e7eb]">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#66666f] flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#5145cd]" /> Availability Windows (
            {state.timezone})
          </h4>
          {state.availabilitySlots.filter((s) => s.is_active !== false).length ===
          0 ? (
            <p className="text-xs text-[#66666f]">
              No active weekly windows configured yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {state.availabilitySlots
                .filter((s) => s.is_active !== false)
                .map((s, idx) => (
                  <span
                    key={idx}
                    className="rounded-lg bg-[#fafafc] border border-[#e7e7eb] px-2.5 py-1 text-xs font-mono text-[#171717]"
                  >
                    {WEEKDAY_NAMES[s.day_of_week]} {s.start_time.slice(0, 5)}–
                    {s.end_time.slice(0, 5)}
                  </span>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
