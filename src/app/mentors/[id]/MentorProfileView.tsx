"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { PUBLIC_MENTOR_DISPLAY_RULES } from "@/config/advancement";
import type { ServiceCode } from "@/lib/supabase/types";
import {
  ShieldCheck,
  Award,
  Star,
  Calendar,
  Briefcase,
  GraduationCap,
  CheckCircle2,
  ExternalLink,
  AlertTriangle,
  ArrowLeft,
  Clock,
  Loader2,
} from "lucide-react";

export interface PublicServiceItem {
  code: ServiceCode;
  customServiceId?: string;
  title: string;
  durationMinutes: number;
  pricePaise: number;
  isCustomPriced: boolean;
  deliverable: string;
  isActiveForBookings: boolean;
}

export interface PublicSlotDay {
  dateIso: string;
  label: string;
  slots: Array<{ id: string; startTime: string; endTime: string }>;
}

export interface HydratedMentorProfile {
  id: string;
  name: string;
  avatarUrl: string | null;
  employer: string;
  jobTitle: string;
  headline: string | null;
  bio: string | null;
  linkedinUrl: string | null;
  experienceYears: number;
  domains: string[];
  verificationStatus: string;
  accountStatus: string;
  isAdvanced: boolean;
  slaComplianceRate: number;
  completedSessionsCount: number;
  rating: number;
  reviewsCount: number;
  isPublished: boolean;
  isPreviewOnly: boolean;
  missingGates: string[];
  services: PublicServiceItem[];
  upcomingDays: PublicSlotDay[];
  workExperiences: Array<{
    company: string;
    role: string;
    startYear: number | null;
    endYear: number | null;
    isCurrent: boolean;
  }>;
  education: Array<{
    institution: string;
    degree: string;
    field: string | null;
    graduationYear: number | null;
  }>;
  reviews: Array<{
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
  }>;
}

export function MentorProfileView({
  mentor,
}: {
  mentor: HydratedMentorProfile;
}) {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  const [selectedServiceIdx, setSelectedServiceIdx] = React.useState(0);
  const [selectedDayIdx, setSelectedDayIdx] = React.useState(0);
  const [selectedSlotId, setSelectedSlotId] = React.useState<string | null>(
    mentor.upcomingDays[0]?.slots[0]?.id || null
  );
  const [notes, setNotes] = React.useState("");
  const [claiming, setClaiming] = React.useState(false);
  const [claimMsg, setClaimMsg] = React.useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const selectedService = mentor.services[selectedServiceIdx] || null;
  const selectedDay = mentor.upcomingDays[selectedDayIdx] || null;
  const selectedSlot =
    selectedDay?.slots.find((s) => s.id === selectedSlotId) ||
    selectedDay?.slots[0] ||
    null;

  const showNumericRating =
    mentor.reviewsCount >=
    PUBLIC_MENTOR_DISPLAY_RULES.minReviewsBeforeShowingRating;

  const handleBookSession = async () => {
    setClaimMsg(null);
    if (!isAuthenticated || !user) {
      router.push(`/login?returnUrl=/mentors/${mentor.id}`);
      return;
    }
    if (!mentor.isPublished) {
      setClaimMsg({
        type: "error",
        text: "This mentor profile is in preview mode and cannot accept bookings yet.",
      });
      return;
    }
    if (!selectedService || !selectedDay || !selectedSlot) {
      setClaimMsg({
        type: "error",
        text: "Select an available service and time slot first.",
      });
      return;
    }

    setClaiming(true);
    try {
      const startIso = new Date(
        `${selectedDay.dateIso}T${selectedSlot.startTime}:00+05:30`
      ).toISOString();
      const endIso = new Date(
        new Date(startIso).getTime() +
          selectedService.durationMinutes * 60 * 1000
      ).toISOString();

      const res = await fetch("/api/checkout/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mentorId: mentor.id,
          serviceCode: selectedService.code,
          slotId: selectedSlot.id,
          sessionStart: startIso,
          sessionEnd: endIso,
          preSessionNotes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not hold booking slot.");
      }

      setClaimMsg({
        type: "success",
        text: `Slot held (Ref: ${data.booking_ref}). Complete checkout in your Student Dashboard -> Bookings.`,
      });
    } catch (err: unknown) {
      setClaimMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Booking failed.",
      });
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fafafc] text-[#171717] pt-24 pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/mentors"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#66666f] hover:text-[#171717]"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Accredited Mentors
          </Link>
        </div>

        {mentor.isPreviewOnly && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-extrabold">
                  Preview Mode — Not Yet Publicly Bookable
                </div>
                <p className="text-amber-800 mt-0.5">
                  Missing publication gates: {mentor.missingGates.join(" • ")}
                </p>
              </div>
            </div>
            <Link
              href="/mentor"
              className="px-3.5 py-2 rounded-xl bg-amber-700 text-white font-bold whitespace-nowrap"
            >
              Complete in Mentor Console
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Profile Details */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-[#e7e7eb] rounded-3xl p-7 shadow-2xs space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 rounded-2xl bg-[#5145cd]/10 text-[#5145cd] flex items-center justify-center font-extrabold text-xl shrink-0">
                  {mentor.name
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-extrabold tracking-tight">
                      {mentor.name}
                    </h1>
                    {mentor.verificationStatus === "approved" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#16834a] text-[11px] font-bold">
                        <ShieldCheck className="w-3.5 h-3.5" /> Verified Pedigree
                      </span>
                    )}
                    {mentor.isAdvanced && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[11px] font-bold">
                        <Award className="w-3.5 h-3.5" /> Advanced Mentor
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-[#66666f]">
                    {mentor.jobTitle} @ {mentor.employer} • {mentor.experienceYears}+ YoE
                  </p>
                  {mentor.linkedinUrl && (
                    <a
                      href={mentor.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#5145cd] hover:underline"
                    >
                      LinkedIn <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              {mentor.headline && (
                <div className="p-3.5 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] text-sm font-semibold">
                  {mentor.headline}
                </div>
              )}

              {mentor.bio && (
                <p className="text-sm text-[#66666f] leading-relaxed">
                  {mentor.bio}
                </p>
              )}

              {/* Metrics Strip */}
              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="p-3.5 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                  <div className="text-[10px] font-bold uppercase text-[#66666f]">
                    Completed
                  </div>
                  <div className="text-xl font-extrabold mt-0.5">
                    {mentor.completedSessionsCount}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                  <div className="text-[10px] font-bold uppercase text-[#66666f]">
                    Candidate Rating
                  </div>
                  <div className="text-xl font-extrabold mt-0.5 flex items-center gap-1">
                    {showNumericRating ? (
                      <>
                        <span>{mentor.rating.toFixed(1)}</span>
                        <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                      </>
                    ) : (
                      <span className="text-xs font-bold text-[#5145cd]">
                        New ({mentor.reviewsCount} reviews)
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                  <div className="text-[10px] font-bold uppercase text-[#66666f]">
                    48h SLA Rate
                  </div>
                  <div className="text-xl font-extrabold text-[#16834a] mt-0.5">
                    {mentor.slaComplianceRate}%
                  </div>
                </div>
              </div>

              {mentor.domains.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {mentor.domains.map((dom) => (
                    <span
                      key={dom}
                      className="px-2.5 py-1 rounded-lg bg-[#fafafc] border border-[#e7e7eb] text-xs font-medium text-[#171717]"
                    >
                      {dom}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Work History & Education */}
            {(mentor.workExperiences.length > 0 || mentor.education.length > 0) && (
              <div className="bg-white border border-[#e7e7eb] rounded-3xl p-7 shadow-2xs space-y-5">
                {mentor.workExperiences.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-sm font-extrabold flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-[#5145cd]" /> Career Timeline
                    </h2>
                    <div className="space-y-2.5">
                      {mentor.workExperiences.map((w, i) => (
                        <div
                          key={i}
                          className="p-3.5 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold">{w.role}</div>
                            <div className="text-[#66666f]">{w.company}</div>
                          </div>
                          <span className="font-mono text-[#66666f]">
                            {w.startYear || ""} – {w.isCurrent ? "Present" : w.endYear || ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {mentor.education.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-sm font-extrabold flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-[#5145cd]" /> Education
                    </h2>
                    <div className="space-y-2">
                      {mentor.education.map((e, i) => (
                        <div
                          key={i}
                          className="p-3.5 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold">{e.institution}</div>
                            <div className="text-[#66666f]">
                              {e.degree} {e.field ? `in ${e.field}` : ""}
                            </div>
                          </div>
                          {e.graduationYear && (
                            <span className="font-mono text-[#66666f]">
                              {e.graduationYear}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Real Verified Reviews */}
            <div className="bg-white border border-[#e7e7eb] rounded-3xl p-7 shadow-2xs space-y-4">
              <h2 className="text-sm font-extrabold">
                Verified Candidate Reviews ({mentor.reviewsCount})
              </h2>
              {mentor.reviews.length === 0 ? (
                <p className="text-xs text-[#66666f]">
                  No written candidate reviews published yet. Ratings unlock after{" "}
                  {PUBLIC_MENTOR_DISPLAY_RULES.minReviewsBeforeShowingRating} completed reviews.
                </p>
              ) : (
                <div className="space-y-3">
                  {mentor.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-amber-700 inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          {rev.rating.toFixed(1)}
                        </span>
                        <span className="text-[#66666f] font-mono text-[11px]">
                          {new Date(rev.createdAt).toLocaleDateString("en-IN")}
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="text-xs text-[#171717]">{rev.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Booking Widget */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-[#e7e7eb] rounded-3xl p-6 sm:p-7 shadow-sm space-y-5 sticky top-24">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5145cd]">
                  Escrow-Protected Booking
                </span>
                <h2 className="text-xl font-extrabold mt-0.5">
                  Select Service &amp; IST Time Slot
                </h2>
              </div>

              {mentor.services.length === 0 ? (
                <p className="text-xs text-[#66666f] p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb]">
                  No qualified services active yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {mentor.services.map((svc, idx) => (
                    <button
                      key={`${svc.code}-${svc.customServiceId || idx}`}
                      type="button"
                      onClick={() => setSelectedServiceIdx(idx)}
                      className={`w-full text-left p-3.5 rounded-2xl border flex items-start justify-between cursor-pointer ${
                        selectedServiceIdx === idx
                          ? "border-[#5145cd] bg-[#5145cd]/6"
                          : "border-[#e7e7eb] bg-[#fafafc]"
                      }`}
                    >
                      <div>
                        <div className="text-xs font-extrabold">{svc.title}</div>
                        <div className="text-[11px] text-[#66666f] mt-0.5">
                          {svc.durationMinutes} min • {svc.deliverable}
                        </div>
                      </div>
                      <div className="font-extrabold text-sm text-[#171717] shrink-0 ml-2">
                        ₹{Math.round(svc.pricePaise / 100)}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {mentor.upcomingDays.length === 0 ? (
                <div className="p-4 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] text-xs text-[#66666f]">
                  No open upcoming slots configured for the next 7 days.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Calendar className="w-4 h-4 text-[#5145cd]" />
                    Choose Date (IST)
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {mentor.upcomingDays.map((day, i) => (
                      <button
                        key={day.dateIso}
                        type="button"
                        onClick={() => {
                          setSelectedDayIdx(i);
                          setSelectedSlotId(day.slots[0]?.id || null);
                        }}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer ${
                          selectedDayIdx === i
                            ? "bg-[#5145cd] text-white border-[#5145cd]"
                            : "bg-[#fafafc] border-[#e7e7eb] text-[#171717]"
                        }`}
                      >
                        {day.label}
                      </button>
                    ))}
                  </div>

                  {selectedDay && (
                    <div className="grid grid-cols-2 gap-2">
                      {selectedDay.slots.map((sl) => (
                        <button
                          key={sl.id}
                          type="button"
                          onClick={() => setSelectedSlotId(sl.id)}
                          className={`p-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            selectedSlot?.id === sl.id
                              ? "bg-[#5145cd] text-white border-[#5145cd]"
                              : "bg-[#fafafc] border-[#e7e7eb]"
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {sl.startTime}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Session Context / Target Role Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share target companies, role level, or focus areas..."
                  className="w-full p-3 rounded-xl bg-[#fafafc] border border-[#e7e7eb] text-xs"
                />
              </div>

              {claimMsg && (
                <div
                  className={`p-3 rounded-xl text-xs border ${
                    claimMsg.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-red-50 border-red-200 text-red-700"
                  }`}
                >
                  {claimMsg.text}
                </div>
              )}

              <button
                type="button"
                disabled={
                  claiming ||
                  !mentor.isPublished ||
                  !selectedService ||
                  !selectedSlot
                }
                onClick={handleBookSession}
                className="w-full py-3 rounded-xl bg-[#5145cd] hover:bg-[#4336be] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {claiming ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Holding Slot...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" /> Reserve Slot &amp; Proceed
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
