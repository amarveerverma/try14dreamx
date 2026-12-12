"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { launchRazorpayCheckout } from "@/lib/payments/razorpay-client";
import { PUBLIC_MENTOR_DISPLAY_RULES } from "@/config/advancement";
import type { ServiceCode } from "@/lib/supabase/types";
import { MotionCard, AnimatedNumber } from "@/components/ui/motion";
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
  ArrowRight,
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
  Lock,
  Zap,
  Compass,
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

  const initials = mentor.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const firstName = mentor.name.split(" ")[0] || mentor.name;
  const primaryDomain = mentor.domains[0] || "Career Mentorship";
  const approvedCodesSummary =
    mentor.services.length > 0
      ? mentor.services
          .map((s) => s.code)
          .slice(0, 4)
          .join(", ")
      : "Qualified Services";

  const selectedPriceRupees = selectedService
    ? Math.round(selectedService.pricePaise / 100)
    : 0;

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
    <div className="min-h-screen bg-[#FCF9F8] text-[#1C1B1B] pt-20 pb-20">
      {/* Sub-navigation Breadcrumb & Trust Strip */}
      <div className="border-y border-[#E7E7EB] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#52525B]">
            <Link
              href="/mentors"
              className="inline-flex items-center gap-1 font-semibold text-[#52525B] hover:text-[#3828B5] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Mentors Directory</span>
            </Link>
            <span className="text-[#A1A1AA]">/</span>
            <span className="font-medium text-[#52525B]">{primaryDomain}</span>
            <span className="text-[#A1A1AA]">/</span>
            <span className="font-bold text-[#171717]">{mentor.name}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mentor.verificationStatus === "approved" && (
              <>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#16834A]">
                  <CheckCircle2 className="w-3 h-3" /> Verified Pedigree
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#3828B5]">
                  <ShieldCheck className="w-3 h-3" /> 3-Check Audited
                </span>
              </>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F7F7F8] border border-[#E7E7EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#171717]">
              <Clock className="w-3 h-3 text-[#5145CD]" /> {mentor.slaComplianceRate}% 48h Deliverable SLA
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {referralCode && (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-white border border-[#C7D2FE] border-l-4 border-l-[#6B38D4] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Gift className="w-4 h-4 text-[#5145CD] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[#171717]">
                  Invited via DreamX Referral ({referralCode})
                </div>
                <p className="text-[#52525B] mt-0.5">
                  Sign up before booking to link your referral attribution — Razorpay Nodal Escrow &amp; 48h structured deliverable SLA included.
                </p>
              </div>
            </div>
            {!isAuthenticated && (
              <Link
                href={`/signup?ref=${encodeURIComponent(referralCode)}`}
                className="tactile px-3.5 py-2 rounded-lg bg-[#5145CD] hover:bg-[#3828B5] text-white font-semibold whitespace-nowrap self-start sm:self-center"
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
                <div className="font-bold">
                  Preview Mode — Not Yet Publicly Bookable
                </div>
                <p className="text-amber-800 mt-0.5">
                  Missing publication gates: {mentor.missingGates.join(" • ")}
                </p>
              </div>
            </div>
            <Link
              href="/mentor"
              className="tactile px-3.5 py-2 rounded-lg bg-amber-700 text-white font-semibold whitespace-nowrap"
            >
              Complete in Mentor Console
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT COLUMN: Mentor Credibility, Philosophy, Career, Sample Scorecard & Reviews */}
          <div className="lg:col-span-7 space-y-6">
            {/* 1. Hero & 3-Check Verification Card */}
            <MotionCard className="p-6 sm:p-7 rounded-2xl bg-white border border-[#E7E7EB] space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="relative shrink-0">
                  {mentor.avatarUrl ? (
                    <img
                      src={mentor.avatarUrl}
                      alt={mentor.name}
                      className="w-20 h-20 rounded-2xl object-cover border border-[#E7E7EB] bg-[#F7F7F8]"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-[#EEF2FF] border border-[#C7D2FE] text-[#3828B5] flex items-center justify-center font-bold text-2xl">
                      {initials}
                    </div>
                  )}
                  {mentor.verificationStatus === "approved" && (
                    <span
                      title="Verified Pedigree"
                      className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#16834A] text-white border-2 border-white flex items-center justify-center shadow-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#171717]">
                      {mentor.name}
                    </h1>
                    {mentor.isAdvanced ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#5516BE] text-[11px] font-semibold">
                        <Award className="w-3 h-3" /> Level-2 Advanced Mentor
                      </span>
                    ) : mentor.verificationStatus === "approved" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] text-[#3828B5] text-[11px] font-semibold">
                        <ShieldCheck className="w-3 h-3" /> Accredited Mentor
                      </span>
                    ) : null}
                    {unlockedBadges.slice(0, 2).map((b) => (
                      <span
                        key={b.code}
                        title={b.perkLabel}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#16834A] text-[11px] font-semibold"
                      >
                        <Sparkles className="w-3 h-3" /> {b.title}
                      </span>
                    ))}
                  </div>

                  <p className="text-sm sm:text-base font-semibold text-[#171717]">
                    {mentor.jobTitle} @ {mentor.employer}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#52525B] pt-0.5">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Briefcase className="w-3.5 h-3.5 text-[#5145CD]" />
                      {mentor.experienceYears}+ Years Industry Experience
                    </span>
                    {mentor.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#5145CD]" />
                        {mentor.location} (IST)
                      </span>
                    )}
                    {mentor.languages && mentor.languages.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Languages className="w-3.5 h-3.5 text-[#5145CD]" />
                        {mentor.languages.join(", ")}
                      </span>
                    )}
                  </div>

                  {(mentor.linkedinUrl || mentor.portfolioUrl) && (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {mentor.linkedinUrl && (
                        <a
                          href={mentor.linkedinUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#5145CD] hover:underline"
                        >
                          LinkedIn Profile <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {mentor.portfolioUrl && (
                        <a
                          href={mentor.portfolioUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#5145CD] hover:underline"
                        >
                          <Globe className="w-3 h-3" /> Portfolio / GitHub <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 4-Column Metric Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                    Completed
                  </div>
                  <div className="text-2xl font-bold text-[#171717] mt-1 tabular-nums font-mono">
                    <AnimatedNumber value={mentor.completedSessionsCount} />
                  </div>
                  <div className="text-[11px] font-medium text-[#16834A] mt-0.5">
                    100% Escrowed
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                    Avg Rating
                  </div>
                  <div className="text-2xl font-bold text-[#171717] mt-1 tabular-nums font-mono flex items-baseline gap-1">
                    {showNumericRating ? (
                      <>
                        <span>{mentor.rating.toFixed(1)}</span>
                        <span className="text-xs font-medium text-[#71717A]">/5.0</span>
                      </>
                    ) : (
                      <span className="text-sm font-bold text-[#5145CD]">New</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#52525B] mt-0.5">
                    {showNumericRating
                      ? `${mentor.reviewsCount} verified review${mentor.reviewsCount === 1 ? "" : "s"}`
                      : "Visible from review #1"}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                    Calendar Sync
                  </div>
                  <div className="text-2xl font-bold text-[#171717] mt-1 tabular-nums font-mono">
                    IST
                  </div>
                  <div className="text-[11px] text-[#52525B] mt-0.5">
                    {mentor.upcomingDays.length > 0
                      ? `${mentor.upcomingDays.length} active days`
                      : "On demand"}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                    48h SLA
                  </div>
                  <div className="text-2xl font-bold text-[#16834A] mt-1 tabular-nums font-mono">
                    {mentor.slaComplianceRate}%
                  </div>
                  <div className="text-[11px] text-[#52525B] mt-0.5">
                    Audited Rubrics
                  </div>
                </div>
              </div>

              {/* Embedded DreamX 3-Check Verification Checklist */}
              <div className="rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#171717]">
                    <ShieldCheck className="w-4 h-4 text-[#16834A]" />
                    <span>DreamX 3-Check Verification Checklist</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      mentor.verificationStatus === "approved"
                        ? "bg-emerald-50 border border-emerald-200 text-[#16834A]"
                        : "bg-amber-50 border border-amber-200 text-[#A7670B]"
                    }`}
                  >
                    {mentor.verificationStatus === "approved"
                      ? "Fully Accredited"
                      : "Verification Pending"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-lg bg-white border border-[#E7E7EB] p-3 text-xs space-y-1">
                    <div className="font-bold text-[#171717] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16834A] shrink-0" />
                      <span>1. Identity KYC</span>
                    </div>
                    <p className="text-[11px] text-[#52525B] leading-snug">
                      Government ID proof verified by DreamX Trust Ops.
                    </p>
                  </div>

                  <div className="rounded-lg bg-white border border-[#E7E7EB] p-3 text-xs space-y-1">
                    <div className="font-bold text-[#171717] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16834A] shrink-0" />
                      <span>2. Track Record</span>
                    </div>
                    <p className="text-[11px] text-[#52525B] leading-snug">
                      {mentor.employer} tenure &amp; LinkedIn pedigree audited.
                    </p>
                  </div>

                  <div className="rounded-lg bg-white border border-[#E7E7EB] p-3 text-xs space-y-1">
                    <div className="font-bold text-[#171717] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16834A] shrink-0" />
                      <span>3. Qualified SKUs</span>
                    </div>
                    <p className="text-[11px] text-[#52525B] leading-snug">
                      Approved evaluator for {approvedCodesSummary}.
                    </p>
                  </div>
                </div>
              </div>
            </MotionCard>

            {/* 2. Mentorship Philosophy, Headline & Focus Domains */}
            <MotionCard className="p-6 sm:p-7 rounded-2xl bg-white border border-[#E7E7EB] space-y-4">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#5145CD]" />
                <h2 className="text-base font-bold text-[#171717]">
                  Mentorship Philosophy &amp; Focus
                </h2>
              </div>

              {mentor.headline && (
                <div className="p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] text-sm font-semibold text-[#171717]">
                  {mentor.headline}
                </div>
              )}

              {mentor.bio ? (
                <p className="text-sm text-[#52525B] leading-relaxed whitespace-pre-line">
                  {mentor.bio}
                </p>
              ) : (
                <p className="text-xs text-[#71717A]">
                  Accredited DreamX practitioner focused on structured rubric evaluation, actionable session deliverables, and realistic hiring-bar feedback.
                </p>
              )}

              {(mentor.domains.length > 0 || (mentor.skills && mentor.skills.length > 0)) && (
                <div className="pt-2 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
                    Specialized Focus &amp; Core Capabilities
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {mentor.domains.map((dom) => (
                      <span
                        key={dom}
                        className="px-3 py-1 rounded-lg bg-[#F7F7F8] border border-[#E7E7EB] text-xs font-semibold text-[#171717]"
                      >
                        {dom}
                      </span>
                    ))}
                    {(mentor.skills || []).map((skill) => (
                      <span
                        key={skill}
                        className="px-3 py-1 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-xs font-semibold text-[#3828B5]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </MotionCard>

            {/* 3. Verified Career Timeline & Education (Real DB Records) */}
            {(mentor.workExperiences.length > 0 || mentor.education.length > 0) && (
              <MotionCard className="p-6 sm:p-7 rounded-2xl bg-white border border-[#E7E7EB] space-y-5">
                {mentor.workExperiences.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-[#171717] flex items-center gap-2">
                        <Briefcase className="w-4 h-4 text-[#5145CD]" />
                        <span>Verified Career History</span>
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-[#16834A]">
                        Pedigree Audited
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {mentor.workExperiences.map((w, i) => (
                        <div
                          key={i}
                          className="p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] flex flex-col justify-between gap-1 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-bold text-[#171717]">{w.role}</div>
                            <span className="font-mono text-[11px] text-[#71717A] whitespace-nowrap">
                              {w.startYear || ""} – {w.isCurrent ? "Present" : w.endYear || ""}
                            </span>
                          </div>
                          <div className="text-[#52525B] font-medium">{w.company}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {mentor.education.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-[#E7E7EB]">
                    <h2 className="text-base font-bold text-[#171717] flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-[#5145CD]" />
                      <span>Academic Background</span>
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {mentor.education.map((e, i) => (
                        <div
                          key={i}
                          className="p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-bold text-[#171717]">{e.institution}</div>
                            <div className="text-[#52525B]">
                              {e.degree} {e.field ? `in ${e.field}` : ""}
                            </div>
                          </div>
                          {e.graduationYear && (
                            <span className="font-mono text-[11px] text-[#71717A]">
                              {e.graduationYear}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </MotionCard>
            )}

            {/* 4. Illustrative Sample 48h Deliverable Scorecard Preview */}
            <MotionCard className="p-6 sm:p-7 rounded-2xl bg-white border border-[#E7E7EB] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#5145CD]" />
                    <h2 className="text-base font-bold text-[#171717]">
                      Sample 48h Deliverable Scorecard Preview
                    </h2>
                  </div>
                  <p className="text-xs text-[#52525B] mt-0.5">
                    Every booking guarantees a structured written verdict, top-3 evidence-backed weaknesses, and concrete next steps within 48 hours.
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] font-mono text-[11px] font-semibold text-[#3828B5]">
                  Illustrative Preview · 48h SLA
                </span>
              </div>

              <div className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7E7EB]">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                      Structured Report Format
                    </div>
                    <div className="text-sm font-bold text-[#171717] mt-0.5">
                      {selectedService
                        ? `${selectedService.code}: ${selectedService.title}`
                        : "Structured 1:1 Diagnostic Evaluation"}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-[#16834A]">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verdict + Top-3 Evidence Steps
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  {[
                    { label: "Problem Framing & Role Alignment", pct: "88%", note: "Target-Ready", color: "bg-[#16834A]" },
                    { label: "Core Technical / Artifact Execution", pct: "82%", note: "Strong", color: "bg-[#5145CD]" },
                    { label: "Edge Cases, Metrics & Latency Rigor", pct: "68%", note: "7-Day Fix Track", color: "bg-[#A7670B]" },
                    { label: "Communication & Ownership Clarity", pct: "84%", note: "Strong", color: "bg-[#2864C5]" },
                  ].map((bar) => (
                    <div key={bar.label} className="space-y-1">
                      <div className="flex items-center justify-between font-medium">
                        <span className="text-[#171717]">{bar.label}</span>
                        <span className="font-mono text-[#52525B]">{bar.note}</span>
                      </div>
                      <div className="h-2 rounded-full bg-white border border-[#E7E7EB] overflow-hidden">
                        <div className={`h-full rounded-full ${bar.color}`} style={{ width: bar.pct }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg bg-white border border-[#E7E7EB] p-3 font-mono text-[11px] text-[#52525B] leading-relaxed">
                  &ldquo;Concrete session evidence is logged per weakness alongside a 7-day practical step—eligible for ₹149 Mentor Fix Verification once you revise your work.&rdquo;
                </div>
              </div>
            </MotionCard>

            {/* 5. Verified Candidate Reviews */}
            <MotionCard className="p-6 sm:p-7 rounded-2xl bg-white border border-[#E7E7EB] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#171717]">
                  Verified Candidate Reviews ({mentor.reviewsCount})
                </h2>
                <span className="text-[11px] text-[#71717A] font-medium">
                  Blind-released post-report
                </span>
              </div>

              {mentor.reviews.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] text-xs text-[#52525B]">
                  No written candidate reviews published yet. Ratings appear publicly immediately after the first verified session review is submitted.
                </div>
              ) : (
                <div className="space-y-3">
                  {mentor.reviews.map((rev, idx) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-full bg-[#EEF2FF] text-[#3828B5] font-bold text-[11px] flex items-center justify-center">
                            #{idx + 1}
                          </span>
                          <span className="font-semibold text-[#171717]">
                            Verified Candidate
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 font-bold font-mono text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                            {rev.rating.toFixed(1)}
                          </span>
                          <span className="text-[#71717A] font-mono text-[11px]">
                            {new Date(rev.createdAt).toLocaleDateString("en-IN")}
                          </span>
                        </div>
                      </div>
                      {rev.comment && (
                        <p className="text-xs sm:text-[13px] text-[#171717] leading-relaxed">
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </MotionCard>
          </div>

          {/* RIGHT STICKY COLUMN: Direct Booking Widget + Urgent Smart Match Fallback */}
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
            <MotionCard className="bg-white border border-[#E7E7EB] rounded-2xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#5145CD]">
                    Direct Mentor Booking
                  </span>
                  <h2 className="text-xl font-bold text-[#171717] mt-0.5">
                    Book {firstName}
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-[#16834A]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16834A]" /> Live Calendar
                </span>
              </div>

              {/* Step 1: Choose Service Module */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#171717]">
                    1. Choose Service Module
                  </span>
                  <span className="text-[11px] text-[#71717A]">All include 48h SLA</span>
                </div>

                {mentor.services.length === 0 ? (
                  <p className="text-xs text-[#52525B] p-4 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB]">
                    No qualified services active yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {mentor.services.map((svc, idx) => {
                      const active = selectedServiceIdx === idx;
                      return (
                        <button
                          key={`${svc.code}-${svc.customServiceId || idx}`}
                          type="button"
                          onClick={() => setSelectedServiceIdx(idx)}
                          className={`tactile w-full text-left p-3.5 rounded-xl border flex items-start justify-between gap-3 cursor-pointer transition-all ${
                            active
                              ? "border-[#5145CD] bg-[#EEF2FF]/70 ring-1 ring-[#5145CD]/25"
                              : "border-[#E7E7EB] bg-[#F7F7F8] hover:border-[#C8C4D6]"
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                active ? "border-[#5145CD]" : "border-[#C8C4D6]"
                              }`}
                            >
                              {active && (
                                <span className="w-2 h-2 rounded-full bg-[#5145CD]" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-[#171717]">
                                  {svc.code}: {svc.title}
                                </span>
                                {idx === 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#5145CD] text-[9px] font-bold uppercase text-white">
                                    Top Pick
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#52525B] mt-0.5 line-clamp-2">
                                {svc.durationMinutes} min • {svc.deliverable}
                              </div>
                            </div>
                          </div>
                          <div className="font-mono font-bold text-sm text-[#171717] shrink-0 tabular-nums">
                            ₹{Math.round(svc.pricePaise / 100).toLocaleString("en-IN")}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 2: Select Slot (Asia/Kolkata IST) */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#171717] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#5145CD]" />
                    2. Select Slot (Asia/Kolkata IST)
                  </span>
                  <span className="text-[11px] font-semibold text-[#16834A]">
                    • Instant Same-Day Lock
                  </span>
                </div>

                {mentor.upcomingDays.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] text-xs text-[#52525B]">
                    No open upcoming slots configured for the next 7 days. Try Smart Match below!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {mentor.upcomingDays.map((day, i) => (
                        <button
                          key={day.dateIso}
                          type="button"
                          onClick={() => {
                            setSelectedDayIdx(i);
                            setSelectedSlotId(day.slots[0]?.id || null);
                          }}
                          className={`tactile px-3 py-2 rounded-lg border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                            selectedDayIdx === i
                              ? "bg-[#5145CD] text-white border-[#5145CD]"
                              : "bg-[#F7F7F8] border-[#E7E7EB] text-[#171717] hover:bg-white"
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
                            className={`tactile p-2.5 rounded-lg border text-xs font-bold font-mono inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                              selectedSlot?.id === sl.id
                                ? "bg-[#5145CD] text-white border-[#5145CD]"
                                : "bg-[#F7F7F8] border-[#E7E7EB] text-[#171717] hover:bg-white"
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>
                              {sl.startTime}–{sl.endTime}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] px-3 py-2 text-[11px] font-medium text-[#3828B5] flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>10-minute checkout hold applied while completing Razorpay payment</span>
                </div>
              </div>

              {/* Context Notes & Optional Resume */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#171717] mb-1.5">
                    Session Context / Target Role Notes
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Share target companies, role level, or focus areas..."
                    className="w-full p-3 rounded-lg bg-[#F7F7F8] border border-[#E7E7EB] text-xs text-[#171717] focus:bg-white focus:border-[#5145CD] focus:outline-none"
                  />
                </div>

                {isAuthenticated && user && user.id !== mentor.id && (
                  <div className="p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#171717]">
                        <FileText className="w-3.5 h-3.5 text-[#5145CD]" />
                        <span>Candidate Resume (Optional)</span>
                      </div>
                      <label className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5145CD] hover:underline cursor-pointer">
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
                      <label className="flex items-center gap-2 text-xs text-[#52525B] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={attachResume}
                          onChange={(e) => setAttachResume(e.target.checked)}
                          className="rounded border-[#C8C4D6] text-[#5145CD]"
                        />
                        <span>
                          Share <strong className="text-[#171717]">{savedResumeName || "Saved Resume"}</strong> with mentor
                        </span>
                      </label>
                    ) : (
                      <p className="text-[11px] text-[#71717A]">
                        No saved resume on profile yet. Upload above or manage in Settings.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Live Price & Escrow Guarantee Breakdown */}
              {selectedService && (
                <div className="rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] p-4 space-y-2 text-xs">
                  <div className="flex justify-between text-[#52525B]">
                    <span>Base Fee ({selectedService.code})</span>
                    <span className="font-mono font-semibold text-[#171717]">
                      ₹{selectedPriceRupees.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#52525B]">
                    <span>Verification &amp; Escrow Protection</span>
                    <span className="font-mono font-semibold text-[#16834A]">₹0 (Included)</span>
                  </div>
                  <div className="flex justify-between text-[#52525B]">
                    <span>Platform Membership Discounts</span>
                    <span className="text-[11px] text-[#52525B]">Applied in Pro/Elite checkout</span>
                  </div>
                  <div className="pt-2 border-t border-[#E7E7EB] flex items-center justify-between">
                    <div>
                      <div className="font-bold text-sm text-[#171717]">Total Payable</div>
                      <div className="text-[10px] text-[#71717A]">Razorpay / UPI / Netbanking</div>
                    </div>
                    <div className="font-mono font-bold text-xl text-[#3828B5] tabular-nums">
                      ₹{selectedPriceRupees.toLocaleString("en-IN")}
                    </div>
                  </div>
                </div>
              )}

              {/* Guarantee Box */}
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 text-[11px] text-[#14532D] flex items-start gap-2 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#16834A] shrink-0 mt-0.5" />
                <div>
                  <strong>Enforceable 48h Audit SLA &amp; Escrow Protection:</strong> Free reschedules &ge; 1h before session; automatic escrow refund protection if mentor cancels or misses the 48h deliverable SLA.
                </div>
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

              {heldOrder && (
                <div className="p-4 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#3828B5]">
                      Held Order • {heldOrder.bookingRef}
                    </span>
                    <span className="font-mono font-bold text-[#171717]">
                      ₹{Math.round(heldOrder.amountPaise / 100).toLocaleString("en-IN")}
                    </span>
                  </div>
                  {heldOrder.provider === "test_mode" ? (
                    <button
                      type="button"
                      disabled={confirming}
                      onClick={handleConfirmTestCheckout}
                      className="tactile w-full py-2.5 rounded-lg bg-[#16834A] hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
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
                      className="tactile w-full py-2.5 rounded-lg bg-[#5145CD] hover:bg-[#3828B5] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {confirming ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Verifying Razorpay Payment...
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" /> Pay ₹{Math.round(heldOrder.amountPaise / 100).toLocaleString("en-IN")} &amp; Confirm Booking
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="space-y-2">
                      {heldOrder.checkoutUrl ? (
                        <a
                          href={heldOrder.checkoutUrl}
                          className="tactile w-full py-2.5 rounded-lg bg-[#5145CD] hover:bg-[#3828B5] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                        >
                          <CreditCard className="w-4 h-4" /> Proceed to Checkout
                        </a>
                      ) : (
                        <Link
                          href={`/dashboard/bookings?order_id=${encodeURIComponent(heldOrder.orderId)}`}
                          className="tactile w-full py-2.5 rounded-lg bg-[#5145CD] hover:bg-[#3828B5] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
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
                  className="tactile w-full py-2.5 rounded-lg bg-[#171717] hover:bg-black text-white text-xs font-bold inline-flex items-center justify-center gap-2"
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
                className="tactile tactile-target w-full py-3.5 rounded-lg bg-[#5145CD] hover:bg-[#3828B5] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-xs shadow-[#5145CD]/25 transition-colors"
              >
                {claiming ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Holding Slot...
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" />
                    <span>
                      {heldOrder
                        ? "Hold New Slot"
                        : selectedService
                        ? `Proceed to Secure Booking (₹${selectedPriceRupees.toLocaleString("en-IN")})`
                        : "Reserve Slot & Proceed"}
                    </span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[10px] text-[#71717A] font-medium">
                <span>Encrypted Checkout</span>
                <span>Instant Confirmation</span>
                <span>Google Calendar Sync</span>
              </div>
            </MotionCard>

            {/* Urgent Smart Match Fallback Card */}
            <div className="rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] p-4 flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-[#6B38D4] shrink-0 mt-0.5" />
              <div className="space-y-1.5 text-xs">
                <div className="font-bold text-[#171717]">
                  Need an urgent mock within 6 hours?
                </div>
                <p className="text-[#52525B] leading-relaxed">
                  If {firstName}&apos;s calendar slots don&apos;t match your interview timeline, our Smart Match engine routes you to another verified mentor immediately.
                </p>
                <Link
                  href="/dashboard?tab=discover"
                  className="inline-flex items-center gap-1 font-bold text-[#5145CD] hover:underline"
                >
                  <span>Dispatch via Smart Match AI Track</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
