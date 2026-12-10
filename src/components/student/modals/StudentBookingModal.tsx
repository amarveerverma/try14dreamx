"use client";

import * as React from "react";
import {
  Lock,
  UserCheck,
  Radio,
  Calendar,
  Clock,
  Trash2,
  Plus,
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  ShieldCheck,
  Sparkles,
  Gift,
  Ticket,
  Wallet,
} from "lucide-react";
import { TRANSPARENT_SPLIT_INFO } from "@/config/referrals";
import confetti from "canvas-confetti";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { launchRazorpayCheckout } from "@/lib/payments/razorpay-client";
import {
  type PublicDirectoryMentor,
  type HydratedBookingSlot,
  type RawAvailabilitySlot,
  type RawAvailabilityException,
  type RawBusyWindow,
  computeIstUpcomingSlots,
  mapDirectoryMentorToPreview,
} from "@/lib/mentors/directory-client";
import {
  buildQuickSameDaySmartMatchWindows,
  getIstDateOffsetIso,
} from "@/lib/mentors/smart-match-windows";
import { StudentModal } from "../ui/StudentModal";
import { StudentStatusBadge } from "../ui/StudentStatusBadge";
import {
  getServiceById,
  formatPaise,
  calculateBundlePricing,
  MentorPreview,
} from "../types";

function createTestPaymentRef(orderId: string): string {
  return `test_pay_${orderId}_${Date.now()}`;
}

export interface BookingConfirmationPayload {
  bookingId?: string;
  bookingRef?: string;
  serviceId: string;
  mode: "Direct" | "Smart Match";
  mentor?: MentorPreview;
  slotDateLabel: string;
  slotTimeLabel: string;
  preferredWindows?: string[];
  listedPricePaise: number;
  appliedDiscountLabel: string;
  discountPaise: number;
  finalPaidPaise: number;
}

export interface StudentBookingModalProps {
  open: boolean;
  serviceId: string | null;
  preselectedMentorSlug?: string;
  membershipTier: string;
  onClose: () => void;
  onBookingConfirmed: (payload: BookingConfirmationPayload) => void;
}

export function StudentBookingModal({
  open,
  serviceId,
  preselectedMentorSlug,
  membershipTier,
  onClose,
  onBookingConfirmed,
}: StudentBookingModalProps) {
  const router = useRouter();
  const service = serviceId ? getServiceById(serviceId) : null;
  const isAsyncRoast = Boolean(service && ["A01", "A02", "A03", "A04"].includes(service.id));
  const supportsSmartMatch = !isAsyncRoast && (service ? service.bookingModes.includes("Smart Match") : true);

  const [asyncArtifactUrl, setAsyncArtifactUrl] = React.useState<string>("");
  const [asyncVideoLink, setAsyncVideoLink] = React.useState<string>("");
  const [asyncStudentNote, setAsyncStudentNote] = React.useState<string>("");
  const [asyncMentorOptionalId, setAsyncMentorOptionalId] = React.useState<string>("");
  const [isAnonymousMode, setIsAnonymousMode] = React.useState<boolean>(false);
  const [privacyDocs, setPrivacyDocs] = React.useState<Array<{ id: string; title: string; doc_type: string }>>([]);
  const [sharedDocumentIds, setSharedDocumentIds] = React.useState<string[]>([]);
  const [privacyScanBusy, setPrivacyScanBusy] = React.useState<boolean>(false);
  const [privacyScanFindings, setPrivacyScanFindings] = React.useState<Array<{ type: string; advice: string }>>([]);
  const [redactedResumeText, setRedactedResumeText] = React.useState<string>("");

  const [approvedMentors, setApprovedMentors] = React.useState<MentorPreview[]>([]);
  const [loadingDirectory, setLoadingDirectory] = React.useState<boolean>(false);
  const [slotsByMentorId, setSlotsByMentorId] = React.useState<
    Record<string, HydratedBookingSlot[]>
  >({});
  const [priceByMentorId, setPriceByMentorId] = React.useState<Record<string, number>>({});
  const [loadingSlotsFor, setLoadingSlotsFor] = React.useState<string | null>(null);

  const [step, setStep] = React.useState<"configure" | "checkout" | "verifying">("configure");
  const [bookingMode, setBookingMode] = React.useState<"Direct" | "Smart Match">("Direct");
  const [selectedMentorId, setSelectedMentorId] = React.useState<string>("");
  const [selectedSlotId, setSelectedSlotId] = React.useState<string>("");
  const [preferredWindows, setPreferredWindows] = React.useState<string[]>([]);
  const [newDate, setNewDate] = React.useState<string>("");
  const [newTimeWindow, setNewTimeWindow] = React.useState<string>("19:30 – 20:30 IST");
  const [issueSummary, setIssueSummary] = React.useState<string>("");
  const [customPriceInr, setCustomPriceInr] = React.useState<string>("");
  const [studentResumeUrl, setStudentResumeUrl] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [verifyingMsg, setVerifyingMsg] = React.useState<string>("");
  const [quickTodayWindows, setQuickTodayWindows] = React.useState<
    ReturnType<typeof buildQuickSameDaySmartMatchWindows>
  >([]);
  const [aiMatchStage, setAiMatchStage] = React.useState<0 | 1 | 2>(2);
  const [couponInput, setCouponInput] = React.useState<string>("");
  const [appliedCoupon, setAppliedCoupon] = React.useState<string>("");
  const [couponFeedback, setCouponFeedback] = React.useState<string | null>(null);
  const [useWalletCredit, setUseWalletCredit] = React.useState<boolean>(false);
  const [quotingPrice, setQuotingPrice] = React.useState<boolean>(false);
  const [liveQuote, setLiveQuote] = React.useState<{
    original_amount_paise?: number;
    discount_type?: string;
    applied_label?: string;
    discount_paise?: number;
    coupon_code?: string | null;
    coupon_error?: string | null;
    wallet_available_paise?: number;
    wallet_used_paise?: number;
    final_amount_paise?: number;
  } | null>(null);

  React.useEffect(() => {
    if (!open || bookingMode !== "Smart Match") return;
    setAiMatchStage(0);
    const t1 = window.setTimeout(() => setAiMatchStage(1), 420);
    const t2 = window.setTimeout(() => setAiMatchStage(2), 920);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [open, bookingMode, serviceId]);

  React.useEffect(() => {
    if (!open || !service) return;
    let active = true;
    setStep("configure");
    setErrorMsg(null);
    setCouponInput("");
    setAppliedCoupon("");
    setCouponFeedback(null);
    setUseWalletCredit(false);
    setLiveQuote(null);
    setAsyncArtifactUrl("");
    setAsyncVideoLink("");
    setAsyncStudentNote("");
    setAsyncMentorOptionalId("");
    setIsAnonymousMode(false);
    setSharedDocumentIds([]);
    setPrivacyScanFindings([]);
    setRedactedResumeText("");
    setIssueSummary("");
    setCustomPriceInr(String(Math.round(service.listPricePaise / 100)));
    const initialQuick = buildQuickSameDaySmartMatchWindows(service.durationMinutes);
    setQuickTodayWindows(initialQuick);
    setPreferredWindows((prev) =>
      prev.length > 0 ? prev : initialQuick.slice(0, 2).map((w) => w.label)
    );
    setNewDate((prev) => prev || getIstDateOffsetIso(0));
    setLoadingDirectory(true);
    setSlotsByMentorId({});

    const loadStudentResume = async () => {
      try {
        const [res, privRes] = await Promise.all([
          fetch("/api/student/profile", { cache: "no-store" }),
          fetch("/api/student/privacy-centre", { cache: "no-store" }),
        ]);
        if (privRes.ok && active) {
          const pJson = await privRes.json();
          const docs = Array.isArray(pJson?.documents) ? pJson.documents : [];
          setPrivacyDocs(docs);
          setSharedDocumentIds(docs.map((d: { id: string }) => d.id));
        }
        if (!res.ok || !active) return;
        const json = await res.json();
        const rUrl = json?.studentProfile?.resume_url;
        const sharePref = json?.studentProfile?.privacy_settings?.share_resume_with_booked_mentors;
        if (rUrl && sharePref !== false) {
          setStudentResumeUrl(String(rUrl));
        } else {
          setStudentResumeUrl(null);
        }
      } catch {
        // Non-blocking fallback
      }
    };
    void loadStudentResume();

    const loadMentors = async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("get_public_mentor_directory");
        if (!active) return;
        if (error || !Array.isArray(data)) {
          setApprovedMentors([]);
          return;
        }
        const matched = (data as unknown as PublicDirectoryMentor[])
          .filter(
            (m) =>
              Array.isArray(m.approvedServiceCodes) &&
              m.approvedServiceCodes.includes(service.id)
          )
          .map((m) => mapDirectoryMentorToPreview(m));

        setApprovedMentors(matched);

        const preselected = preselectedMentorSlug
          ? matched.find(
              (m) => m.slug === preselectedMentorSlug || m.id === preselectedMentorSlug
            )
          : matched[0];

        if (matched.length === 0 && supportsSmartMatch) {
          setBookingMode("Smart Match");
          setSelectedMentorId("");
        } else {
          setBookingMode("Direct");
          setSelectedMentorId(preselected?.id ?? matched[0]?.id ?? "");
        }
        setSelectedSlotId("");
      } finally {
        if (active) setLoadingDirectory(false);
      }
    };
    void loadMentors();
    return () => {
      active = false;
    };
  }, [open, service, preselectedMentorSlug, supportsSmartMatch]);

  React.useEffect(() => {
    if (!open || !service || bookingMode !== "Direct" || !selectedMentorId) return;
    if (slotsByMentorId[selectedMentorId]) {
      const firstOpen = slotsByMentorId[selectedMentorId].find(
        (s) => s.status === "Available"
      );
      setSelectedSlotId(firstOpen?.id ?? "");
      return;
    }

    let active = true;
    setLoadingSlotsFor(selectedMentorId);
    const loadSlots = async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("get_public_mentor_profile", {
          p_identifier: selectedMentorId,
        });
        if (!active) return;
        if (error || !data || typeof data !== "object") {
          setSlotsByMentorId((prev) => ({ ...prev, [selectedMentorId]: [] }));
          return;
        }
        const record = data as Record<string, unknown>;
        if (record.access_status !== "published") {
          setSlotsByMentorId((prev) => ({ ...prev, [selectedMentorId]: [] }));
          return;
        }
        const mentorPayload = (record.mentor || {}) as Record<string, unknown>;

        const profileServices = Array.isArray(mentorPayload.services)
          ? (mentorPayload.services as Array<{ code?: string; pricePaise?: number }>)
          : [];
        const matchedSvc = profileServices.find((s) => s.code === service.id);
        if (matchedSvc?.pricePaise) {
          setPriceByMentorId((prev) => ({
            ...prev,
            [selectedMentorId]: Number(matchedSvc.pricePaise),
          }));
        }

        const computed = computeIstUpcomingSlots({
          availabilitySlots: Array.isArray(mentorPayload.slots)
            ? (mentorPayload.slots as RawAvailabilitySlot[])
            : [],
          exceptions: Array.isArray(mentorPayload.exceptions)
            ? (mentorPayload.exceptions as RawAvailabilityException[])
            : [],
          busyWindows: Array.isArray(mentorPayload.busyWindows)
            ? (mentorPayload.busyWindows as RawBusyWindow[])
            : [],
          durationMinutes: service.durationMinutes,
          daysAhead: 7,
        });

        setSlotsByMentorId((prev) => ({ ...prev, [selectedMentorId]: computed }));
        const firstOpen = computed.find((s) => s.status === "Available");
        setSelectedSlotId(firstOpen?.id ?? "");
      } finally {
        if (active) setLoadingSlotsFor(null);
      }
    };
    void loadSlots();
    return () => {
      active = false;
    };
  }, [open, service, bookingMode, selectedMentorId, slotsByMentorId]);

  const activeMentor =
    approvedMentors.find((m) => m.id === selectedMentorId) ?? approvedMentors[0];

  const fetchLiveQuote = React.useCallback(
    async (couponOverride?: string, walletOverride?: boolean) => {
      if (!service || bookingMode !== "Direct") return;
      setQuotingPrice(true);
      try {
        const res = await fetch("/api/pricing/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            serviceCode: service.id,
            mentorId: activeMentor?.id || null,
            isBundle: false,
            couponCode: (couponOverride ?? appliedCoupon) || null,
            useWalletCredit: walletOverride ?? useWalletCredit,
          }),
        });
        const json = await res.json();
        if (res.ok && json?.pricing) {
          setLiveQuote(json.pricing);
          if (json.pricing.coupon_error) {
            setCouponFeedback(String(json.pricing.coupon_error));
          } else if (json.pricing.coupon_code) {
            setCouponFeedback(`Applied ${json.pricing.coupon_code} (${json.pricing.applied_label})`);
          } else {
            setCouponFeedback(null);
          }
        }
      } catch {
        // Non-blocking quote fallback
      } finally {
        setQuotingPrice(false);
      }
    },
    [service, bookingMode, activeMentor, appliedCoupon, useWalletCredit]
  );

  React.useEffect(() => {
    if (open && step === "checkout" && bookingMode === "Direct") {
      void fetchLiveQuote();
    }
  }, [open, step, bookingMode, fetchLiveQuote]);

  if (!open || !service) return null;

  const mentorSlots = activeMentor ? slotsByMentorId[activeMentor.id] || [] : [];
  const activeSlot = mentorSlots.find((s) => s.id === selectedSlotId);
  const effectiveListPricePaise =
    bookingMode === "Direct" && activeMentor && priceByMentorId[activeMentor.id]
      ? priceByMentorId[activeMentor.id]
      : service.listPricePaise;
  const pricing = calculateBundlePricing(effectiveListPricePaise, membershipTier, false);

  const customOfferPaise = Math.max(
    0,
    Math.round(Number(customPriceInr || 0) * 100)
  );
  const directPayablePaise =
    liveQuote && typeof liveQuote.final_amount_paise === "number"
      ? Number(liveQuote.final_amount_paise)
      : pricing.payablePaise;
  const activePayablePaise =
    bookingMode === "Smart Match" ? customOfferPaise : directPayablePaise;

  const handleAddWindow = () => {
    if (!newDate) {
      setErrorMsg("Select a valid future date in Asia/Kolkata (IST).");
      return;
    }
    const entry = `${newDate} · ${newTimeWindow}`;
    if (preferredWindows.includes(entry)) {
      setErrorMsg("Duplicate availability window — each preferred window must be distinct.");
      return;
    }
    setPreferredWindows((prev) => [...prev, entry]);
    setErrorMsg(null);
  };

  const handlePayAndConfirm = async () => {
    setErrorMsg(null);
    setStep("verifying");
    try {
      if (isAsyncRoast) {
        setVerifyingMsg("Preparing Async Roast & Fix escrow order...");
        const orderRes = await fetch("/api/async-reviews/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            step: "create_order",
            serviceCode: service!.id,
            mentorId: asyncMentorOptionalId || null,
            artifactUrls: [asyncArtifactUrl.trim(), studentResumeUrl || ""].filter(Boolean),
            studentNote: asyncStudentNote.trim(),
            studentVideoLink: isAnonymousMode ? null : asyncVideoLink.trim() || null,
            isAnonymousMode,
            sharedDocumentIds,
            redactedResumeText: redactedResumeText.trim() || null,
          }),
        });
        const orderJson = await orderRes.json();
        if (!orderRes.ok) {
          throw new Error(orderJson?.error || "Could not initialize Async Roast checkout.");
        }

        if (orderJson.razorpayRequired) {
          setVerifyingMsg("Opening Razorpay Checkout...");
          const rzpRes = await launchRazorpayCheckout({
            description: `${service!.name} (Async 48h)`,
            preCreated: {
              mode: "order",
              order_id: orderJson.orderId,
              amount: Number(orderJson.amountPaise || service!.listPricePaise),
              currency: orderJson.currency || "INR",
              key_id: orderJson.keyId,
            },
            verifyEndpoint: "/api/async-reviews/checkout",
            verifyBody: {
              step: "confirm",
              serviceCode: service!.id,
              mentorId: asyncMentorOptionalId || null,
              artifactUrls: [asyncArtifactUrl.trim(), studentResumeUrl || ""].filter(Boolean),
              studentNote: asyncStudentNote.trim(),
              studentVideoLink: isAnonymousMode ? null : asyncVideoLink.trim() || null,
              isAnonymousMode,
              sharedDocumentIds,
              redactedResumeText: redactedResumeText.trim() || null,
            },
            onStageChange: setVerifyingMsg,
          });
          if (rzpRes.status === "cancelled") {
            throw new Error("Payment cancelled. No charge was made.");
          }
          if (rzpRes.status === "failed") {
            throw new Error(rzpRes.error);
          }
        } else {
          setVerifyingMsg("Confirming Async Roast submission...");
          const confRes = await fetch("/api/async-reviews/checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              step: "confirm",
              serviceCode: service!.id,
              mentorId: asyncMentorOptionalId || null,
              artifactUrls: [asyncArtifactUrl.trim(), studentResumeUrl || ""].filter(Boolean),
              studentNote: asyncStudentNote.trim(),
              studentVideoLink: isAnonymousMode ? null : asyncVideoLink.trim() || null,
              isAnonymousMode,
              sharedDocumentIds,
              redactedResumeText: redactedResumeText.trim() || null,
            }),
          });
          const confJson = await confRes.json();
          if (!confRes.ok) {
            throw new Error(confJson?.error || "Async Roast confirmation failed.");
          }
        }

        onBookingConfirmed({
          serviceId: service!.id,
          mode: "Direct",
          slotDateLabel: "Async (No Scheduling Needed)",
          slotTimeLabel: "Delivered within 48h SLA",
          listedPricePaise: service!.listPricePaise,
          appliedDiscountLabel: "Async Roast & Fix",
          discountPaise: 0,
          finalPaidPaise: service!.listPricePaise,
        });
        onClose();
        return;
      }

      if (bookingMode === "Direct") {
        if (!activeMentor || !activeSlot) {
          throw new Error("Please select an approved mentor and open IST slot.");
        }
        setVerifyingMsg("Acquiring atomic 10-minute server slot hold...");
        const claimRes = await fetch("/api/checkout/claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mentorId: activeMentor.id,
            serviceCode: service.id,
            slotId: activeSlot.availabilitySlotId || null,
            sessionStart: activeSlot.sessionStartIso,
            sessionEnd: activeSlot.sessionEndIso,
            couponCode: appliedCoupon || undefined,
            useWalletCredit,
            resumeUrl: isAnonymousMode ? undefined : studentResumeUrl || undefined,
            isAnonymousMode,
            sharedDocumentIds,
            redactedResumeText: redactedResumeText.trim() || undefined,
          }),
        });
        const claimData = await claimRes.json();
        if (!claimRes.ok) {
          throw new Error(claimData?.error || "Could not lock the selected IST slot.");
        }

        const provider = claimData.paymentOrder?.provider;
        const orderId = claimData.paymentOrder?.orderId || claimData.bookingRef;

        if (provider === "test_mode") {
          setVerifyingMsg("Completing dev-mode escrow checkout confirmation...");
          const confirmRes = await fetch("/api/checkout/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bookingId: claimData.bookingId,
              orderId,
              paymentReference: createTestPaymentRef(orderId),
            }),
          });
          const confirmData = await confirmRes.json();
          if (!confirmRes.ok) {
            throw new Error(confirmData?.error || "Payment confirmation failed.");
          }
        } else if (provider === "razorpay") {
          setVerifyingMsg("Opening Razorpay Checkout...");
          const rzpOutcome = await launchRazorpayCheckout({
            description: `${service.name} (${claimData.bookingRef})`,
            preCreated: {
              mode: "order",
              order_id: orderId,
              amount: Number(claimData.amountPaise || pricing.payablePaise),
              currency: "INR",
              key_id: claimData.paymentOrder?.keyId,
            },
            verifyBody: {
              purpose: "booking",
              bookingId: claimData.bookingId,
            },
            onStageChange: setVerifyingMsg,
          });
          if (rzpOutcome.status === "cancelled") {
            throw new Error("Payment cancelled. Your slot hold remains active for 10 minutes under My Bookings.");
          }
          if (rzpOutcome.status === "failed") {
            throw new Error(rzpOutcome.error);
          }
        } else {
          onClose();
          if (claimData.paymentOrder?.checkoutUrl) {
            window.location.assign(claimData.paymentOrder.checkoutUrl);
          } else {
            router.push(`/dashboard/bookings?order_id=${encodeURIComponent(orderId)}`);
          }
          return;
        }

        void confetti({
          particleCount: 70,
          spread: 68,
          origin: { y: 0.65 },
          colors: ["#6366F1", "#8B5CF6", "#10B981"],
        });

        onBookingConfirmed({
          bookingId: claimData.bookingId,
          bookingRef: claimData.bookingRef,
          serviceId: service.id,
          mode: "Direct",
          mentor: activeMentor,
          slotDateLabel: activeSlot.dateLabel,
          slotTimeLabel: activeSlot.timeLabel,
          listedPricePaise: pricing.subtotalPaise,
          appliedDiscountLabel: pricing.appliedLabel,
          discountPaise: pricing.discountPaise,
          finalPaidPaise: Number(claimData.amountPaise || pricing.payablePaise),
        });
        onClose();
      } else {
        setVerifyingMsg("Opening Razorpay Escrow Checkout for Smart Match...");
        const smOutcome = await launchRazorpayCheckout<{
          smartMatch?: { request_id?: string; request_ref?: string };
        }>({
          description: `Smart Match Escrow Offer — ${service.name}`,
          createOrderBody: {
            purpose: "smart_match",
            serviceCode: service.id,
            pricingMode: "custom_offer",
            customOfferPaise: activePayablePaise,
            issueSummary: issueSummary.trim(),
            preSessionNotes: issueSummary.trim(),
          },
          verifyBody: {
            purpose: "smart_match",
            serviceCode: service.id,
            pricingMode: "custom_offer",
            customOfferPaise: activePayablePaise,
            issueSummary: issueSummary.trim(),
            preSessionNotes: issueSummary.trim(),
            preferredWindows,
            resumeUrl: isAnonymousMode ? undefined : studentResumeUrl || undefined,
            isAnonymousMode,
            sharedDocumentIds,
            redactedResumeText: redactedResumeText.trim() || undefined,
          },
          onStageChange: setVerifyingMsg,
        });
        if (smOutcome.status === "cancelled") {
          throw new Error("Smart Match checkout cancelled. No money was charged and no mentors were dispatched.");
        }
        if (smOutcome.status === "failed") {
          throw new Error(smOutcome.error);
        }

        const smData = smOutcome.data?.smartMatch || {};
        void confetti({
          particleCount: 70,
          spread: 68,
          origin: { y: 0.65 },
          colors: ["#6366F1", "#8B5CF6", "#10B981"],
        });

        onBookingConfirmed({
          bookingId: smData.request_id,
          bookingRef: smData.request_ref,
          serviceId: service.id,
          mode: "Smart Match",
          slotDateLabel: `Preferred: ${preferredWindows[0]?.split(" · ")[0] ?? "Upcoming"}`,
          slotTimeLabel: `${preferredWindows.length} IST window(s) submitted`,
          preferredWindows,
          listedPricePaise: service.listPricePaise,
          appliedDiscountLabel: "Custom Offer Escrow",
          discountPaise: Math.max(0, service.listPricePaise - activePayablePaise),
          finalPaidPaise: activePayablePaise,
        });
        onClose();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Checkout verification failed.");
      setStep("checkout");
    }
  };

  const footerContent =
    step === "configure" ? (
      <>
        <button
          type="button"
          onClick={onClose}
          className="tactile rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F9F9FB] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            if (isAsyncRoast) {
              if (!asyncArtifactUrl.trim() && !studentResumeUrl) {
                setErrorMsg("Provide an artifact URL (LinkedIn / GitHub / Drive) or upload a resume on your profile.");
                return;
              }
              setErrorMsg(null);
              setStep("checkout");
              return;
            }
            if (bookingMode === "Direct") {
              if (!activeMentor || !activeSlot || activeSlot.status !== "Available") {
                setErrorMsg("Please select an approved mentor and an available IST time slot.");
                return;
              }
            } else {
              if (issueSummary.trim().length < 10) {
                setErrorMsg(
                  "Please describe the specific issue you are facing (at least 10 characters) so mentors know how to help."
                );
                return;
              }
              if (!Number.isFinite(customOfferPaise) || customOfferPaise < 19900) {
                setErrorMsg("Minimum custom Smart Match offer is ₹199.");
                return;
              }
              if (preferredWindows.length === 0) {
                setErrorMsg("Add at least one preferred IST availability window for Smart Match.");
                return;
              }
            }
            setErrorMsg(null);
            setStep("checkout");
          }}
          className="tactile tactile-target rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] shadow-xs shadow-[#6366F1]/25 cursor-pointer"
        >
          Review Offer &amp; Escrow Safety →
        </button>
      </>
    ) : step === "checkout" ? (
      <>
        <button
          type="button"
          onClick={() => setStep("configure")}
          className="tactile rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F9F9FB] cursor-pointer"
        >
          ← Back
        </button>
        <button
          type="button"
          onClick={handlePayAndConfirm}
          className="tactile tactile-target inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] shadow-xs shadow-[#6366F1]/25 cursor-pointer"
        >
          <Lock className="h-3.5 w-3.5" />
          {bookingMode === "Smart Match"
            ? `Pay ${formatPaise(activePayablePaise)} into Escrow & Send Offer`
            : `Pay ${formatPaise(activePayablePaise)} & Verify Booking`}
        </button>
      </>
    ) : undefined;

  return (
    <StudentModal
      open={open}
      onClose={() => step !== "verifying" && onClose()}
      maxWidthClass="max-w-2xl"
      title={`Book ${service.id} — ${service.name}`}
      subtitle={`${service.durationMinutes} min · Deliverable: ${service.deliverableName} (within 48h SLA) · IST`}
      footer={footerContent}
    >
      {step === "configure" && isAsyncRoast && (
        <div className="space-y-4 text-xs sm:text-sm">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 text-xs text-indigo-950">
            <strong>Zero-Scheduling Async Roast &amp; Fix:</strong> No live call or calendar slot
            required. Submit your artifact and receive a structured teardown + Top-3 fixes within{" "}
            <strong>48 hours</strong>.
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-800 mb-1">
              1. Artifact Link to Roast (Resume / LinkedIn / GitHub URL)
            </label>
            <input
              type="url"
              value={asyncArtifactUrl}
              onChange={(e) => setAsyncArtifactUrl(e.target.value)}
              placeholder={
                studentResumeUrl
                  ? "Optional extra URL (your profile resume is already attached)"
                  : "https://linkedin.com/in/... or https://github.com/..."
              }
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-800 mb-1">
              2. Optional Context Video (&le; 5 min — Loom / Unlisted YouTube / Google Drive)
            </label>
            <input
              type="url"
              disabled={isAnonymousMode}
              value={isAnonymousMode ? "" : asyncVideoLink}
              onChange={(e) => setAsyncVideoLink(e.target.value)}
              placeholder={
                isAnonymousMode
                  ? "Disabled in Anonymous Mode (external hosts expose uploader identity)"
                  : "https://www.loom.com/share/... or unlisted YouTube / Drive link"
              }
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs disabled:bg-zinc-100 disabled:text-zinc-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-800 mb-1">
              3. What Do You Want Fixed First?
            </label>
            <textarea
              rows={2}
              value={asyncStudentNote}
              onChange={(e) => setAsyncStudentNote(e.target.value)}
              placeholder="e.g., Applying to backend SDE-2 roles; bullets feel too generic..."
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-800 mb-1">
              4. Mentor Assignment
            </label>
            <select
              value={asyncMentorOptionalId}
              onChange={(e) => setAsyncMentorOptionalId(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">Fastest Verified Mentor Queue (Recommended · 48h SLA)</option>
              {approvedMentors.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName} — {m.headline}
                </option>
              ))}
            </select>
          </div>

          {errorMsg && (
            <p
              key={errorMsg}
              role="alert"
              className="animate-shake text-xs font-semibold text-rose-600 flex items-center gap-1.5 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {errorMsg}
            </p>
          )}

          {/* Anonymous Mock / Review Mode & Selective Document Sharing */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/45 p-3.5 space-y-2.5 text-xs">
            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <p className="font-bold text-[#0F172A] flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#6366F1]" />
                  Enable Anonymous Mode (Masked Candidate Alias)
                </p>
                <p className="text-[11px] text-zinc-600 mt-0.5">
                  Hides your real name, email, phone, LinkedIn, GitHub &amp; Portfolio links from the mentor and auto-generates a PII-redacted brief.
                </p>
              </div>
              <input
                type="checkbox"
                checked={isAnonymousMode}
                onChange={(e) => {
                  const next = e.target.checked;
                  setIsAnonymousMode(next);
                  if (next) setAsyncVideoLink("");
                }}
                className="mt-0.5 h-4 w-4 accent-[#6366F1]"
              />
            </label>

            {isAnonymousMode && (
              <div className="space-y-2 pt-1 border-t border-indigo-200/70">
                <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
                  <strong>Google Meet Privacy Notice:</strong> Google Meet cannot automatically mask your Google Account display name or camera feed. Join from an incognito/secondary Google profile with your camera OFF if you want strict voice-only anonymity. External video links are locked off.
                </p>
                {privacyDocs.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-zinc-700 block">
                      Selective Document Permissions ({sharedDocumentIds.length} selected):
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {privacyDocs.map((d) => {
                        const checked = sharedDocumentIds.includes(d.id);
                        return (
                          <label
                            key={d.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSharedDocumentIds((prev) =>
                                  e.target.checked
                                    ? [...prev, d.id]
                                    : prev.filter((id) => id !== d.id)
                                );
                              }}
                              className="accent-[#6366F1]"
                            />
                            <span>{d.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-700">
                      Optional PII-Redacted Resume Summary / Notes
                    </span>
                    <button
                      type="button"
                      disabled={privacyScanBusy || !(redactedResumeText || asyncStudentNote || issueSummary).trim()}
                      onClick={async () => {
                        setPrivacyScanBusy(true);
                        try {
                          const targetText =
                            redactedResumeText.trim() ||
                            asyncStudentNote.trim() ||
                            issueSummary.trim();
                          const res = await fetch("/api/ai/privacy-scan", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ text: targetText }),
                          });
                          const j = await res.json();
                          if (res.ok) {
                            setPrivacyScanFindings(j.findings || []);
                            if (j.redactedText) setRedactedResumeText(j.redactedText);
                          }
                        } finally {
                          setPrivacyScanBusy(false);
                        }
                      }}
                      className="text-[11px] font-bold text-[#4F46E5] hover:underline disabled:opacity-50"
                    >
                      {privacyScanBusy ? "Scanning PII..." : "Scan & Auto-Redact PII"}
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={redactedResumeText}
                    onChange={(e) => setRedactedResumeText(e.target.value)}
                    placeholder="Optional anonymized background summary (DreamX auto-redacts email/phone/URLs if present)..."
                    className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px]"
                  />
                  {privacyScanFindings.length > 0 && (
                    <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                      AI Privacy Guard redacted: {privacyScanFindings.map((f) => f.type).join(", ")}.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {step === "configure" && !isAsyncRoast && (
        <div className="space-y-4 text-xs sm:text-sm">
          {/* Mode Switch */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setBookingMode("Direct");
                setErrorMsg(null);
              }}
              className={`tactile text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                bookingMode === "Direct"
                  ? "border-[#6366F1] bg-[#EEF2FF]/70 ring-1 ring-[#6366F1]/25"
                  : "border-[#E2E8F0] bg-white hover:bg-[#F9F9FB]"
              }`}
            >
              <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <UserCheck className="h-4 w-4 text-[#6366F1]" />
                Direct Booking
              </p>
              <p className="text-[11px] text-[#475569] mt-1">
                Choose a specific service-approved mentor and lock an exact open IST time slot.
              </p>
            </button>
            <button
              type="button"
              disabled={!supportsSmartMatch}
              onClick={() => {
                setBookingMode("Smart Match");
                setErrorMsg(null);
              }}
              className={`tactile text-left rounded-xl border p-3.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                bookingMode === "Smart Match"
                  ? "border-[#8B5CF6] bg-[#F5F3FF]/80 ring-1 ring-[#8B5CF6]/30"
                  : "border-[#E2E8F0] bg-white hover:bg-[#F9F9FB]"
              }`}
            >
              <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <Radio className="h-4 w-4 text-[#8B5CF6]" />
                Smart Match Dispatch
              </p>
              <p className="text-[11px] text-zinc-600 mt-1">
                {supportsSmartMatch
                  ? "Submit preferred IST windows; Wave 2 at 30m, explicit slot or 100% refund choice at 2h."
                  : "This specialized service supports Direct Booking only."}
              </p>
            </button>
          </div>

          {bookingMode === "Direct" ? (
            <div className="space-y-4">
              <div>
                <span className="block text-xs font-semibold text-zinc-800 mb-2">
                  1. Select Mentor Approved for {service.id} ({approvedMentors.length} verified)
                </span>
                {loadingDirectory ? (
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-600 flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[#5145cd]" />
                    Loading verified mentors for {service.id}...
                  </div>
                ) : approvedMentors.length === 0 ? (
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-600">
                    No direct-booking mentors currently have open IST slots for {service.id}. Switch to Smart Match Dispatch to broadcast your IST windows.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {approvedMentors.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedMentorId(m.id);
                          const available = (slotsByMentorId[m.id] || []).find(
                            (s) => s.status === "Available"
                          );
                          setSelectedSlotId(available?.id ?? "");
                        }}
                        className={`w-full text-left rounded-xl border p-3 transition-colors ${
                          activeMentor?.id === m.id
                            ? "border-[#5145cd] bg-indigo-50/45"
                            : "border-zinc-200 bg-zinc-50/60 hover:bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-zinc-900">
                            {m.displayName} · {m.yearsOfExperience} yrs
                          </span>
                          <StudentStatusBadge label="Approved for Service" tone="success" />
                        </div>
                        <p className="text-[11px] text-zinc-600 mt-0.5">{m.headline}</p>
                        <p className="text-[10px] text-emerald-800 mt-1 font-medium">
                          {m.verificationLabel}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {activeMentor && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-zinc-800">
                      2. Select Available Slot (Asia/Kolkata · IST)
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      Server revalidates & locks slot at checkout
                    </span>
                  </div>
                  {loadingSlotsFor === activeMentor.id ? (
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-600 flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-[#5145cd]" />
                      Computing live IST availability...
                    </div>
                  ) : mentorSlots.length === 0 ? (
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-600">
                      No upcoming open IST slots found for this mentor in the next 7 days.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {mentorSlots.map((slot) => {
                        const isAvailable = slot.status === "Available";
                        const isSelected = selectedSlotId === slot.id;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={!isAvailable}
                            onClick={() => setSelectedSlotId(slot.id)}
                            className={`tactile text-left rounded-xl border p-2.5 text-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                              isSelected && isAvailable
                                ? "border-[#6366F1] bg-[#6366F1] text-white shadow-xs shadow-[#6366F1]/25"
                                : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#6366F1]/40"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-semibold flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                {slot.dateLabel}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                  isSelected && isAvailable
                                    ? "bg-white/20 text-white"
                                    : slot.status === "Available"
                                    ? "bg-emerald-50 text-emerald-800"
                                    : slot.status === "Temporarily held"
                                    ? "bg-amber-50 text-amber-800"
                                    : "bg-zinc-100 text-zinc-500"
                                }`}
                              >
                                {slot.status}
                              </span>
                            </div>
                            <p
                              className={`mt-1 font-mono text-[11px] ${
                                isSelected && isAvailable ? "text-indigo-100" : "text-zinc-500"
                              }`}
                            >
                              {slot.timeLabel}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* 3-Stage AI Smart Match Processing Indicator */}
              <div className="rounded-xl border border-[#E6E4FE] border-l-4 border-l-[#8B5CF6] bg-[#F5F3FF]/70 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={aiMatchStage}
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -3 }}
                      transition={{ duration: 0.18 }}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
                      {aiMatchStage === 0
                        ? "Analyzing requirements..."
                        : aiMatchStage === 1
                        ? "Matching mentors across 14 calibrated dimensions..."
                        : `Found ${approvedMentors.length} verified mentors ready for ${service.id}!`}
                    </motion.span>
                  </AnimatePresence>
                  <span className="font-mono text-[10px] font-bold text-[#6366F1]">
                    {aiMatchStage === 2 ? "100% READY" : aiMatchStage === 1 ? "68%" : "32%"}
                  </span>
                </div>
                <div className="h-1 w-full rounded-full bg-[#E6E4FE] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] transition-all duration-300"
                    style={{
                      width: aiMatchStage === 0 ? "32%" : aiMatchStage === 1 ? "68%" : "100%",
                    }}
                  />
                </div>
              </div>

              {/* Specific Issue Student Is Facing */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="smart-match-issue-input"
                    className="block text-xs font-semibold text-zinc-900"
                  >
                    Specific Issue You Are Facing <span className="text-rose-600">*</span>
                  </label>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {issueSummary.length}/600
                  </span>
                </div>
                <textarea
                  id="smart-match-issue-input"
                  rows={3}
                  maxLength={600}
                  value={issueSummary}
                  onChange={(e) => {
                    setIssueSummary(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Describe what you're stuck on or need reviewed (e.g., failing Tier-1 backend rounds, need targeted resume bullet rewrite & mock feedback)..."
                  className="w-full rounded-xl border border-zinc-300 bg-zinc-50/70 px-3.5 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-[#5145cd] focus:outline-none focus:ring-2 focus:ring-[#5145cd]/20"
                />
              </div>

              {/* Single Custom Offer Price (INR) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="smart-match-custom-price"
                  className="block text-xs font-semibold text-zinc-900"
                >
                  Your Custom Offer Price (Single Amount in INR) <span className="text-rose-600">*</span>
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative w-full sm:w-52">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-[#5145cd] text-sm">
                      ₹
                    </span>
                    <input
                      id="smart-match-custom-price"
                      type="number"
                      min={199}
                      step={10}
                      value={customPriceInr}
                      onChange={(e) => {
                        setCustomPriceInr(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="449"
                      className="w-full rounded-xl border-2 border-[#5145cd]/70 bg-white pl-8 pr-3.5 py-2.5 text-sm font-bold text-zinc-900 focus:border-[#5145cd] focus:outline-none"
                    />
                  </div>
                  <div className="text-[11px] text-zinc-600 space-y-0.5">
                    <p>
                      Standard catalog rate:{" "}
                      <strong className="text-zinc-900">{formatPaise(service.listPricePaise)}</strong>{" "}
                      · Minimum offer: <strong className="text-zinc-900">₹199</strong>
                    </p>
                    <p>
                      Mentors comfortable with your custom price and issue simply Confirm or Decline.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-zinc-800">
                  Your Preferred IST Availability Windows ({preferredWindows.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickTodayWindows.map((qw) => {
                    const alreadyAdded = preferredWindows.includes(qw.label);
                    return (
                      <button
                        key={qw.label}
                        type="button"
                        onClick={() => {
                          if (!alreadyAdded) {
                            setPreferredWindows((prev) => [...prev, qw.label]);
                          }
                        }}
                        disabled={alreadyAdded}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          alreadyAdded
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-indigo-200 bg-indigo-50/70 text-[#5145cd] hover:bg-indigo-100 cursor-pointer"
                        }`}
                      >
                        {alreadyAdded ? `✓ ${qw.badge}: ${qw.timeRange}` : `+ ${qw.badge}: ${qw.timeRange}`}
                      </button>
                    );
                  })}
                </div>
                {preferredWindows.map((win, idx) => (
                  <div
                    key={win}
                    className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-zinc-800 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#5145cd]" />
                      {win}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPreferredWindows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove window ${win}`}
                      className="text-zinc-400 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-dashed border-zinc-300 p-3 flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  min={getIstDateOffsetIso(0)}
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  aria-label="Preferred date"
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
                <select
                  value={newTimeWindow}
                  onChange={(e) => setNewTimeWindow(e.target.value)}
                  aria-label="Preferred IST window"
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="10:30 – 11:30 IST">10:30 – 11:30 IST</option>
                  <option value="14:00 – 15:00 IST">14:00 – 15:00 IST</option>
                  <option value="19:30 – 20:30 IST">19:30 – 20:30 IST</option>
                  <option value="20:30 – 21:30 IST">20:30 – 21:30 IST</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddWindow}
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Window
                </button>
              </div>

              {/* Zero-Panic Escrow Protection Alert */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-3.5 flex items-start gap-2.5 text-xs text-emerald-950">
                <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">
                    Your {formatPaise(activePayablePaise || 0)} Is 100% Safe in DreamX Escrow
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-emerald-900">
                    <li>
                      Mentors only review funded offers—<strong>no mentor receives your money</strong>{" "}
                      until they explicitly accept and complete your session.
                    </li>
                    <li>
                      If no mentor accepts within <strong>2 hours</strong>, your{" "}
                      <strong>/api/smart-match/timeout</strong> protection triggers an instant{" "}
                      <strong>100% Razorpay refund</strong> (or lets you pick an open slot).
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <p
              key={errorMsg}
              role="alert"
              className="animate-shake text-xs font-semibold text-rose-600 flex items-center gap-1.5 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {errorMsg}
            </p>
          )}

          {/* Anonymous Mock / Review Mode & Selective Document Sharing */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/45 p-3.5 space-y-2.5 text-xs">
            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <p className="font-bold text-[#0F172A] flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#6366F1]" />
                  Enable Anonymous Mode (Masked Candidate Alias)
                </p>
                <p className="text-[11px] text-zinc-600 mt-0.5">
                  Hides your real name, email, phone, LinkedIn, GitHub &amp; Portfolio links from the mentor and auto-generates a PII-redacted brief.
                </p>
              </div>
              <input
                type="checkbox"
                checked={isAnonymousMode}
                onChange={(e) => {
                  const next = e.target.checked;
                  setIsAnonymousMode(next);
                  if (next) setAsyncVideoLink("");
                }}
                className="mt-0.5 h-4 w-4 accent-[#6366F1]"
              />
            </label>

            {isAnonymousMode && (
              <div className="space-y-2 pt-1 border-t border-indigo-200/70">
                <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
                  <strong>Google Meet Privacy Notice:</strong> Google Meet cannot automatically mask your Google Account display name or camera feed. Join from an incognito/secondary Google profile with your camera OFF if you want strict voice-only anonymity. External video links are locked off.
                </p>
                {privacyDocs.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-zinc-700 block">
                      Selective Document Permissions ({sharedDocumentIds.length} selected):
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {privacyDocs.map((d) => {
                        const checked = sharedDocumentIds.includes(d.id);
                        return (
                          <label
                            key={d.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSharedDocumentIds((prev) =>
                                  e.target.checked
                                    ? [...prev, d.id]
                                    : prev.filter((id) => id !== d.id)
                                );
                              }}
                              className="accent-[#6366F1]"
                            />
                            <span>{d.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-700">
                      Optional PII-Redacted Resume Summary / Notes
                    </span>
                    <button
                      type="button"
                      disabled={privacyScanBusy || !(redactedResumeText || asyncStudentNote || issueSummary).trim()}
                      onClick={async () => {
                        setPrivacyScanBusy(true);
                        try {
                          const targetText =
                            redactedResumeText.trim() ||
                            asyncStudentNote.trim() ||
                            issueSummary.trim();
                          const res = await fetch("/api/ai/privacy-scan", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ text: targetText }),
                          });
                          const j = await res.json();
                          if (res.ok) {
                            setPrivacyScanFindings(j.findings || []);
                            if (j.redactedText) setRedactedResumeText(j.redactedText);
                          }
                        } finally {
                          setPrivacyScanBusy(false);
                        }
                      }}
                      className="text-[11px] font-bold text-[#4F46E5] hover:underline disabled:opacity-50"
                    >
                      {privacyScanBusy ? "Scanning PII..." : "Scan & Auto-Redact PII"}
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={redactedResumeText}
                    onChange={(e) => setRedactedResumeText(e.target.value)}
                    placeholder="Optional anonymized background summary (DreamX auto-redacts email/phone/URLs if present)..."
                    className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px]"
                  />
                  {privacyScanFindings.length > 0 && (
                    <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                      AI Privacy Guard redacted: {privacyScanFindings.map((f) => f.type).join(", ")}.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {step === "checkout" && (
        <div className="space-y-4 text-xs sm:text-sm">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Service & Duration</span>
              <span className="font-semibold text-zinc-900">
                {service.id} · {service.name} ({service.durationMinutes} min)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Booking Mode & Mentor</span>
              <span className="font-semibold text-zinc-900">
                {bookingMode === "Direct"
                  ? `Direct · ${activeMentor?.displayName ?? "Selected mentor"}`
                  : "Smart Match Dispatch (Approved Mentors)"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Scheduled / Preferred IST</span>
              <span className="font-mono font-medium text-zinc-800">
                {bookingMode === "Direct"
                  ? `${activeSlot?.dateLabel} · ${activeSlot?.timeLabel}`
                  : `${preferredWindows.length} preferred IST window(s)`}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Post-Session Deliverable</span>
              <span className="font-medium text-zinc-800">
                {service.deliverableName} (within 48h)
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-indigo-200/80 bg-white p-4 space-y-2 text-xs">
            <p className="font-bold text-zinc-900">
              {bookingMode === "Smart Match"
                ? "Custom Escrow Offer Summary (INR)"
                : "Authoritative Price Breakdown (INR)"}
            </p>
            {bookingMode === "Smart Match" ? (
              <>
                <div className="flex items-center justify-between text-zinc-700">
                  <span>Standard Listed Price</span>
                  <span className="font-mono tabular-nums">
                    {formatPaise(service.listPricePaise)}
                  </span>
                </div>
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 text-zinc-700">
                  <span className="font-semibold text-zinc-900 block mb-0.5">
                    Issue Shared with Mentors:
                  </span>
                  <span>{issueSummary.trim()}</span>
                </div>
                <div className="pt-2 border-t border-zinc-200 flex items-center justify-between text-sm font-bold text-zinc-900">
                  <span>Custom Offer Payable into Escrow</span>
                  <span className="font-mono text-[#4035b3] tabular-nums">
                    {formatPaise(activePayablePaise)}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between text-zinc-700">
                  <span>Listed Service Price</span>
                  <span className="font-mono tabular-nums">
                    {formatPaise(liveQuote?.original_amount_paise ?? pricing.subtotalPaise)}
                  </span>
                </div>

                {/* Referral Welcome Auto-Applied Badge */}
                {liveQuote?.discount_type === "referral_welcome" && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center justify-between text-emerald-900">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Gift className="h-3.5 w-3.5 text-emerald-600" />
                      Referral Welcome Discount Applied
                    </span>
                    <span className="font-mono font-bold">
                      -{formatPaise(Number(liveQuote.discount_paise || 0))}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between text-emerald-800">
                  <span>
                    Best Eligible Discount (
                    {liveQuote?.applied_label || pricing.appliedLabel})
                  </span>
                  <span className="font-mono tabular-nums">
                    -{formatPaise(liveQuote?.discount_paise ?? pricing.discountPaise)}
                  </span>
                </div>

                {Number(liveQuote?.wallet_used_paise || 0) > 0 && (
                  <div className="flex items-center justify-between text-[#4F46E5] font-semibold">
                    <span>DreamX Wallet Credit Applied</span>
                    <span className="font-mono tabular-nums">
                      -{formatPaise(Number(liveQuote?.wallet_used_paise || 0))}
                    </span>
                  </div>
                )}

                {/* Promo Coupon Input */}
                <div className="pt-2 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Ticket className="h-3.5 w-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Promo coupon code (e.g. LAUNCH75)"
                        className="w-full rounded-lg border border-[#E2E8F0] bg-[#F9F9FB] pl-8 pr-2.5 py-1.5 text-xs font-mono uppercase text-[#0F172A] focus:border-[#6366F1] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={quotingPrice || !couponInput.trim()}
                      onClick={() => {
                        const normalized = couponInput.trim().toUpperCase();
                        setAppliedCoupon(normalized);
                        void fetchLiveQuote(normalized, useWalletCredit);
                      }}
                      className="tactile rounded-lg border border-[#E6E4FE] bg-[#EEF2FF] hover:bg-[#E6E4FE] px-3 py-1.5 text-xs font-bold text-[#4F46E5] disabled:opacity-50 cursor-pointer"
                    >
                      {quotingPrice ? "..." : "Apply"}
                    </button>
                  </div>
                  {couponFeedback && (
                    <p
                      className={`text-[11px] font-semibold ${
                        liveQuote?.coupon_error ? "text-rose-600" : "text-emerald-700"
                      }`}
                    >
                      {couponFeedback}
                    </p>
                  )}
                </div>

                {/* Use DreamX Wallet Credit Toggle */}
                {Number(liveQuote?.wallet_available_paise || 0) > 0 && (
                  <label className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-[#E6E4FE] bg-[#F5F3FF]/70 px-3 py-2.5 cursor-pointer">
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                      <Wallet className="h-4 w-4 text-[#8B5CF6]" />
                      <span>
                        Use DreamX Wallet Credit (
                        {formatPaise(Number(liveQuote?.wallet_available_paise || 0))} available)
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={useWalletCredit}
                      disabled={quotingPrice}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setUseWalletCredit(next);
                        void fetchLiveQuote(appliedCoupon, next);
                      }}
                      className="h-4 w-4 accent-[#6366F1] cursor-pointer"
                    />
                  </label>
                )}

                <div className="pt-2 border-t border-zinc-200 flex items-center justify-between text-sm font-bold text-zinc-900">
                  <span>Final Payable Amount</span>
                  <span className="font-mono text-[#4035b3] tabular-nums">
                    {formatPaise(activePayablePaise)}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 pt-1">{pricing.nonStackingExplanation}</p>
              </>
            )}
          </div>

          {/* Transparent 80/20 Split Card: Where Your Booking Fee Goes */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-3.5 space-y-2 text-[11px] text-[#475569]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#0F172A]">Where Your Booking Fee Goes</span>
              <span className="font-mono text-[10px] font-bold text-[#6366F1]">
                {TRANSPARENT_SPLIT_INFO.mentorSharePct}% / {TRANSPARENT_SPLIT_INFO.platformSharePct}% SPLIT
              </span>
            </div>
            {(() => {
              const basisPaise =
                bookingMode === "Smart Match"
                  ? activePayablePaise
                  : liveQuote?.original_amount_paise ?? pricing.subtotalPaise;
              const mentorPaise = Math.round(
                (basisPaise * TRANSPARENT_SPLIT_INFO.mentorSharePct) / 100
              );
              const platformPaise = Math.max(0, basisPaise - mentorPaise);
              return (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-emerald-800">
                      Mentor Protected ({TRANSPARENT_SPLIT_INFO.mentorSharePct}% of List Price)
                    </span>
                    <span className="font-mono font-bold text-emerald-800">
                      {formatPaise(mentorPaise)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>
                      Platform Escrow, Gateway (~{TRANSPARENT_SPLIT_INFO.gatewayEstimatePct}%),
                      18% GST on Fee &amp; 48h SLA Support
                    </span>
                    <span className="font-mono font-semibold text-[#0F172A]">
                      {formatPaise(platformPaise)}
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>

          {bookingMode === "Smart Match" && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-start gap-2.5 text-xs text-emerald-950">
              <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">
                  Don’t Worry About Your Money — 100% Escrow &amp; 2-Hour Refund Guarantee
                </p>
                <p className="text-[11px] text-emerald-900 leading-relaxed">
                  Your <strong>{formatPaise(activePayablePaise)}</strong> stays securely held in
                  DreamX Escrow. Mentors review only funded offers and either{" "}
                  <strong>Confirm</strong> or <strong>Decline</strong>. If no mentor accepts within{" "}
                  <strong>2 hours</strong>, you get an instant <strong>100% Razorpay refund</strong>{" "}
                  back to your bank/UPI or can choose an open slot.
                </p>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-3.5 space-y-1.5 text-[11px] text-zinc-600">
            <p className="flex items-start gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Cancellation Policy (PRD 12.1):</strong> Cancel at least 1 hour before your
                1:1 session for a 100% full refund. Substantiated post-session quality complaints
                reported within 48 hours qualify for an 80% refund.
              </span>
            </p>
            <p className="flex items-start gap-1.5">
              <Info className="h-3.5 w-3.5 text-[#5145cd] shrink-0 mt-0.5" />
              <span>
                <strong>Server-Authoritative Escrow:</strong> Locks your selected IST slot
                atomically and settles only after structured deliverable submission. No placement
                guarantee is implied.
              </span>
            </p>
          </div>

          {errorMsg && (
            <p
              key={errorMsg}
              role="alert"
              className="animate-shake text-xs font-semibold text-rose-600 flex items-center gap-1.5 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {errorMsg}
            </p>
          )}

          {/* Anonymous Mock / Review Mode & Selective Document Sharing */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/45 p-3.5 space-y-2.5 text-xs">
            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <p className="font-bold text-[#0F172A] flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#6366F1]" />
                  Enable Anonymous Mode (Masked Candidate Alias)
                </p>
                <p className="text-[11px] text-zinc-600 mt-0.5">
                  Hides your real name, email, phone, LinkedIn, GitHub &amp; Portfolio links from the mentor and auto-generates a PII-redacted brief.
                </p>
              </div>
              <input
                type="checkbox"
                checked={isAnonymousMode}
                onChange={(e) => {
                  const next = e.target.checked;
                  setIsAnonymousMode(next);
                  if (next) setAsyncVideoLink("");
                }}
                className="mt-0.5 h-4 w-4 accent-[#6366F1]"
              />
            </label>

            {isAnonymousMode && (
              <div className="space-y-2 pt-1 border-t border-indigo-200/70">
                <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
                  <strong>Google Meet Privacy Notice:</strong> Google Meet cannot automatically mask your Google Account display name or camera feed. Join from an incognito/secondary Google profile with your camera OFF if you want strict voice-only anonymity. External video links are locked off.
                </p>
                {privacyDocs.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-zinc-700 block">
                      Selective Document Permissions ({sharedDocumentIds.length} selected):
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {privacyDocs.map((d) => {
                        const checked = sharedDocumentIds.includes(d.id);
                        return (
                          <label
                            key={d.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSharedDocumentIds((prev) =>
                                  e.target.checked
                                    ? [...prev, d.id]
                                    : prev.filter((id) => id !== d.id)
                                );
                              }}
                              className="accent-[#6366F1]"
                            />
                            <span>{d.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-700">
                      Optional PII-Redacted Resume Summary / Notes
                    </span>
                    <button
                      type="button"
                      disabled={privacyScanBusy || !(redactedResumeText || asyncStudentNote || issueSummary).trim()}
                      onClick={async () => {
                        setPrivacyScanBusy(true);
                        try {
                          const targetText =
                            redactedResumeText.trim() ||
                            asyncStudentNote.trim() ||
                            issueSummary.trim();
                          const res = await fetch("/api/ai/privacy-scan", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ text: targetText }),
                          });
                          const j = await res.json();
                          if (res.ok) {
                            setPrivacyScanFindings(j.findings || []);
                            if (j.redactedText) setRedactedResumeText(j.redactedText);
                          }
                        } finally {
                          setPrivacyScanBusy(false);
                        }
                      }}
                      className="text-[11px] font-bold text-[#4F46E5] hover:underline disabled:opacity-50"
                    >
                      {privacyScanBusy ? "Scanning PII..." : "Scan & Auto-Redact PII"}
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={redactedResumeText}
                    onChange={(e) => setRedactedResumeText(e.target.value)}
                    placeholder="Optional anonymized background summary (DreamX auto-redacts email/phone/URLs if present)..."
                    className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px]"
                  />
                  {privacyScanFindings.length > 0 && (
                    <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                      AI Privacy Guard redacted: {privacyScanFindings.map((f) => f.type).join(", ")}.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {step === "verifying" && (
        <div className="py-10 text-center space-y-3">
          <Loader2 className="h-8 w-8 text-[#5145cd] animate-spin mx-auto" />
          <p className="text-sm font-semibold text-zinc-900">Verifying Payment & Slot State</p>
          <p className="text-xs text-zinc-600 max-w-md mx-auto">{verifyingMsg}</p>
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
            <ShieldCheck className="h-3.5 w-3.5" />
            Server-Authoritative Confirmation
          </span>
        </div>
      )}
    </StudentModal>
  );
}
