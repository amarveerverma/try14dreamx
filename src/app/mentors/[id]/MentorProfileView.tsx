"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { launchRazorpayCheckout } from "@/lib/payments/razorpay-client";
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
  MapPin,
  Languages,
  Globe,
  FileText,
  Upload,
  CreditCard,
  Gift,
  Sparkles,
} from "lucide-react";

export interface PublicServiceItem {
  code: ServiceCode;
  customServiceId?: string;
  title: string;
  durationMinutes: number;
  pricePaise: number;
  isCustomPriced: boolean;
  deliverable: string;
  isActiveForBookings?: boolean;
}

export interface PublicSlotDay {
  dateIso: string;
  label: string;
  slots: Array<{ id: string; startTime: string; endTime: string }>;
}

export interface HydratedMentorProfile {
  id: string;
  slug?: string;
  name: string;
  avatarUrl: string | null;
  employer: string;
  jobTitle: string;
  headline: string | null;
  bio: string | null;
  linkedinUrl: string | null;
  portfolioUrl?: string | null;
  location?: string | null;
  languages?: string[];
  specialization?: string | null;
  skills?: string[];
  experienceYears: number;
  domains: string[];
  verificationStatus: string;
  accountStatus?: string;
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

interface HeldBookingOrder {
  bookingId: string;
  bookingRef: string;
  amountPaise: number;
  holdExpiresAt?: string;
  provider: string;
  orderId: string;
  keyId?: string;
  paymentSessionId?: string;
  checkoutUrl?: string;
}

export interface PublicBadgeItem {
  code: string;
  title: string;
  perkLabel: string;
  accentHex?: string;
}

export function MentorProfileView({
  mentor,
  referralCode,
  unlockedBadges = [],
}: {
  mentor: HydratedMentorProfile;
  referralCode?: string | null;
  unlockedBadges?: PublicBadgeItem[];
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
  const [confirming, setConfirming] = React.useState(false);
  const [heldOrder, setHeldOrder] = React.useState<HeldBookingOrder | null>(null);
  const [confirmedRef, setConfirmedRef] = React.useState<string | null>(null);
  const [attachResume, setAttachResume] = React.useState(true);
  const [savedResumeUrl, setSavedResumeUrl] = React.useState<string | null>(null);
  const [savedResumeName, setSavedResumeName] = React.useState<string | null>(null);
  const [uploadingResume, setUploadingResume] = React.useState(false);
  const [claimMsg, setClaimMsg] = React.useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  React.useEffect(() => {
    if (!isAuthenticated || !user || user.id === mentor.id) return;
    let active = true;
    fetch("/api/student/resume")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d?.success) return;
        if (d.resumeUrl) {
          setSavedResumeUrl(d.resumeUrl);
          setSavedResumeName(d.resumeFileName || "Saved Resume");
        }
      })
      .catch(() => {
        // Optional resume prefill should not block viewing profile
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, user, mentor.id]);

  const handleUploadInlineResume = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setClaimMsg(null);
    setUploadingResume(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/student/resume", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to upload resume.");
      }
      setSavedResumeUrl(data.resumeUrl);
      setSavedResumeName(data.resumeFileName || file.name);
      setAttachResume(true);
    } catch (err: unknown) {
      setClaimMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Could not upload resume.",
      });
    } finally {
      setUploadingResume(false);
      e.target.value = "";
    }
  };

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
    setConfirmedRef(null);
    if (!isAuthenticated || !user) {
      router.push(`/login?returnUrl=/mentors/${mentor.slug || mentor.id}`);
      return;
    }
    if (user.id === mentor.id) {
      setClaimMsg({
        type: "error",
        text: "You cannot book a session with your own mentor profile.",
      });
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
          slotId: selectedSlot.id.startsWith("override-") ? null : selectedSlot.id,
          sessionStart: startIso,
          sessionEnd: endIso,
          preSessionNotes: notes.trim() || undefined,
          resumeUrl:
            attachResume && savedResumeUrl ? savedResumeUrl : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not hold booking slot.");
      }

      const bookingRef = data.bookingRef || data.booking_ref || data.bookingId;
      const order: HeldBookingOrder = {
        bookingId: data.bookingId,
        bookingRef,
        amountPaise: Number(data.amountPaise || selectedService.pricePaise),
        holdExpiresAt: data.holdExpiresAt,
        provider: data.paymentOrder?.provider || "razorpay",
        orderId: data.paymentOrder?.orderId || bookingRef,
        keyId: data.paymentOrder?.keyId,
        paymentSessionId: data.paymentOrder?.paymentSessionId,
        checkoutUrl: data.paymentOrder?.checkoutUrl,
      };
      setHeldOrder(order);
      setClaimMsg({
        type: "success",
        text: `Slot held for 10 minutes (Ref: ${bookingRef}). Complete payment below to lock your session.`,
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

  const handlePayWithRazorpay = async () => {
    if (!heldOrder) return;
    setClaimMsg(null);
    setConfirming(true);
    try {
      const outcome = await launchRazorpayCheckout({
        description: `${selectedService?.title || "Mentorship Session"} (${heldOrder.bookingRef})`,
        prefill: {
          name: user?.name,
          email: user?.email,
          contact: user?.phone,
        },
        preCreated: {
          mode: "order",
          order_id: heldOrder.orderId,
          amount: heldOrder.amountPaise,
          currency: "INR",
          key_id: heldOrder.keyId,
        },
        verifyBody: {
          purpose: "booking",
          bookingId: heldOrder.bookingId,
        },
      });

      if (outcome.status === "cancelled") {
        setClaimMsg({
          type: "error",
          text: `Payment cancelled. Slot hold (${heldOrder.bookingRef}) remains active until expiry — click Pay when ready.`,
        });
        return;
      }
      if (outcome.status === "failed") {
        setClaimMsg({
          type: "error",
          text: outcome.error,
        });
        return;
      }

      const ref = heldOrder.bookingRef;
      setConfirmedRef(ref);
      setHeldOrder(null);
      setClaimMsg({
        type: "success",
        text: `Payment verified & booking confirmed! Reference: ${ref}. Manage this session in your Student Dashboard.`,
      });
    } catch (err: unknown) {
      setClaimMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Payment verification failed.",
      });
    } finally {
      setConfirming(false);
    }
  };

  const handleConfirmTestCheckout = async () => {
    if (!heldOrder) return;
    setClaimMsg(null);
    setConfirming(true);
    try {
      const res = await fetch("/api/checkout/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: heldOrder.bookingId,
          orderId: heldOrder.orderId,
          paymentReference: `test_pay_${heldOrder.orderId}_${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not confirm booking payment.");
      }
      setConfirmedRef(heldOrder.bookingRef);
      setHeldOrder(null);
      setClaimMsg({
        type: "success",
        text: `Booking confirmed! Reference: ${heldOrder.bookingRef}. You can now manage this session in your Student Dashboard.`,
      });
    } catch (err: unknown) {
      setClaimMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Payment confirmation failed.",
      });
    } finally {
      setConfirming(false);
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

        {referralCode && (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-white border border-[#E6E4FE] border-l-4 border-l-[#8B5CF6] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Gift className="w-4 h-4 text-[#6366F1] shrink-0 mt-0.5" />
              <div>
                <div className="font-extrabold text-[#0F172A]">
                  Invited via DreamX Referral ({referralCode})
                </div>
                <p className="text-[#475569] mt-0.5">
                  Sign up before booking to link your referral attribution—100% Razorpay Nodal Escrow &amp; 48h structured deliverable SLA included.
                </p>
              </div>
            </div>
            {!isAuthenticated && (
              <Link
                href={`/signup?ref=${encodeURIComponent(referralCode)}`}
                className="px-3.5 py-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white font-bold whitespace-nowrap self-start sm:self-center"
              >
                Join Free &amp; Book
              </Link>
            )}
          </div>
        )}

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
                    {unlockedBadges.slice(0, 3).map((b) => (
                      <span
                        key={b.code}
                        title={b.perkLabel}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[#4F46E5] text-[11px] font-bold"
                      >
                        <Sparkles className="w-3 h-3" /> {b.title}
                      </span>
                    ))}
                  </div>
                  <p className="text-sm font-medium text-[#66666f]">
                    {mentor.jobTitle} @ {mentor.employer} • {mentor.experienceYears}+ YoE
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {mentor.location && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#66666f]">
                        <MapPin className="w-3.5 h-3.5 text-[#5145cd]" />
                        {mentor.location}
                      </span>
                    )}
                    {mentor.languages && mentor.languages.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#66666f]">
                        <Languages className="w-3.5 h-3.5 text-[#5145cd]" />
                        {mentor.languages.join(", ")}
                      </span>
                    )}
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
                    {mentor.portfolioUrl && (
                      <a
                        href={mentor.portfolioUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#5145cd] hover:underline"
                      >
                        <Globe className="w-3 h-3" /> Portfolio <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {mentor.specialization && (
                    <div className="text-xs font-semibold text-[#5145cd] pt-0.5">
                      Focus: {mentor.specialization}
                    </div>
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

              {mentor.skills && mentor.skills.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#66666f]">
                    Skills &amp; Technical Focus
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {mentor.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 rounded-lg bg-[#5145cd]/6 border border-[#5145cd]/15 text-xs font-semibold text-[#5145cd]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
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

              {isAuthenticated && user && user.id !== mentor.id && (
                <div className="p-3.5 rounded-2xl bg-[#fafafc] border border-[#e7e7eb] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#171717]">
                      <FileText className="w-3.5 h-3.5 text-[#5145cd]" />
                      Candidate Resume (Optional)
                    </div>
                    <label className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5145cd] hover:underline cursor-pointer">
                      {uploadingResume ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Upload className="w-3 h-3" />
                      )}
                      {savedResumeUrl ? "Replace File" : "Upload PDF/DOCX"}
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx"
                        onChange={handleUploadInlineResume}
                        disabled={uploadingResume}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  {savedResumeUrl ? (
                    <label className="flex items-center gap-2 text-xs text-[#66666f] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={attachResume}
                        onChange={(e) => setAttachResume(e.target.checked)}
                        className="rounded border-[#e7e7eb]"
                      />
                      <span>
                        Share <strong className="text-[#171717]">{savedResumeName || "Saved Resume"}</strong> with mentor for this booking
                      </span>
                    </label>
                  ) : (
                    <p className="text-[11px] text-[#66666f]">
                      No saved resume on profile yet. Upload above or manage in Settings.
                    </p>
                  )}
                </div>
              )}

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

              {heldOrder && (
                <div className="p-4 rounded-2xl bg-[#5145cd]/6 border border-[#5145cd]/25 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-[#5145cd]">
                      Held Order • {heldOrder.bookingRef}
                    </span>
                    <span className="font-extrabold text-[#171717]">
                      ₹{Math.round(heldOrder.amountPaise / 100)}
                    </span>
                  </div>
                  {heldOrder.provider === "test_mode" ? (
                    <button
                      type="button"
                      disabled={confirming}
                      onClick={handleConfirmTestCheckout}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {confirming ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Confirming Payment...
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" /> Complete Checkout &amp; Confirm Booking
                        </>
                      )}
                    </button>
                  ) : heldOrder.provider === "razorpay" ? (
                    <button
                      type="button"
                      disabled={confirming}
                      onClick={handlePayWithRazorpay}
                      className="w-full py-2.5 rounded-xl bg-[#5145cd] hover:bg-[#4336be] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {confirming ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Verifying Razorpay Payment...
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" /> Pay ₹{Math.round(heldOrder.amountPaise / 100)} &amp; Confirm Booking
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="space-y-2">
                      {heldOrder.checkoutUrl ? (
                        <a
                          href={heldOrder.checkoutUrl}
                          className="w-full py-2.5 rounded-xl bg-[#5145cd] hover:bg-[#4336be] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                        >
                          <CreditCard className="w-4 h-4" /> Proceed to Checkout
                        </a>
                      ) : (
                        <Link
                          href={`/dashboard/bookings?order_id=${encodeURIComponent(heldOrder.orderId)}`}
                          className="w-full py-2.5 rounded-xl bg-[#5145cd] hover:bg-[#4336be] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                        >
                          <CreditCard className="w-4 h-4" /> Continue Checkout in Dashboard
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              )}

              {confirmedRef && (
                <Link
                  href="/dashboard?tab=bookings"
                  className="w-full py-2.5 rounded-xl bg-[#171717] hover:bg-black text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  Go to My Bookings ({confirmedRef})
                </Link>
              )}

              <button
                type="button"
                disabled={
                  claiming ||
                  confirming ||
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
                    <CheckCircle2 className="w-4 h-4" />{" "}
                    {heldOrder ? "Hold New Slot" : "Reserve Slot & Proceed"}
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
