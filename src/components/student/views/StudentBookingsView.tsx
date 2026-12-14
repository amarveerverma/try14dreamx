"use client";

import * as React from "react";
import {
  Calendar,
  Clock,
  Lock,
  Video,
  FileCheck,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  MessageSquareWarning,
  RefreshCw,
  ShieldAlert,
  Star,
  Gift,
  MessageSquare,
} from "lucide-react";
import { HydratedBookingSlot } from "@/lib/mentors/directory-client";
import { BookingResolutionStepper } from "@/components/bookings/BookingResolutionStepper";
import { BookingChatDrawer } from "@/components/chat/BookingChatDrawer";
import { StudentModal } from "../ui/StudentModal";
import { AnonymousModeGuide } from "../AnonymousModeGuide";
import { PrepBriefModal } from "../modals/PrepBriefModal";
import { StudentStatusBadge } from "../ui/StudentStatusBadge";
import { StudentBooking, getServiceById, formatPaise } from "../types";
import { MotionCard, MotionTabs } from "@/components/ui/motion";

export interface StudentBookingsViewProps {
  bookings: StudentBooking[];
  initialSelectedId?: string;
  onChooseFallbackSlot: (bookingId: string) => void;
  onChooseFallbackRefund: (bookingId: string) => void;
  onStudentCancelBooking: (bookingId: string) => Promise<void> | void;
  onStudentRescheduleBooking?: (
    bookingId: string,
    newSessionStart: string,
    newSessionEnd: string,
    newSlotId?: string | null
  ) => Promise<{ ok: boolean; error?: string }>;
  onChooseMentorCancelledOption?: (
    bookingId: string,
    choice: "refund" | "reschedule_credit"
  ) => Promise<{ ok: boolean; error?: string }>;
  onSubmitPostSessionIssue: (bookingId: string, issueText: string) => void;
  onJoinSessionToast: (bookingRef: string) => void;
  onJoinSession?: (booking: StudentBooking) => void;
  onCompleteHeldCheckout?: (booking: StudentBooking) => Promise<void> | void;
  onSubmitFeedback?: (
    bookingId: string,
    rating: number,
    feedbackText: string,
    recommendToPeers: boolean,
    extras?: {
      behaviourRating?: number;
      clarityRating?: number;
      disagreementNote?: string;
    }
  ) => Promise<void> | void;
  onRefreshBookings?: () => Promise<void> | void;
  onNavigate: (tab: string, recordId?: string) => void;
}

export function StudentBookingsView({
  bookings,
  initialSelectedId,
  onChooseFallbackSlot,
  onChooseFallbackRefund,
  onStudentCancelBooking,
  onStudentRescheduleBooking,
  onChooseMentorCancelledOption,
  onSubmitPostSessionIssue,
  onJoinSessionToast,
  onJoinSession,
  onCompleteHeldCheckout,
  onSubmitFeedback,
  onRefreshBookings,
  onNavigate,
}: StudentBookingsViewProps) {
  const [activeFilter, setActiveFilter] = React.useState<string>("all");
  const [selectedBookingId, setSelectedBookingId] = React.useState<string | null>(
    initialSelectedId ?? null
  );
  const [cancelModalBooking, setCancelModalBooking] = React.useState<StudentBooking | null>(null);
  const [isCancelling, setIsCancelling] = React.useState(false);

  const [rescheduleModalBooking, setRescheduleModalBooking] = React.useState<StudentBooking | null>(
    null
  );
  const [openSlots, setOpenSlots] = React.useState<HydratedBookingSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = React.useState(false);
  const [slotsError, setSlotsError] = React.useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = React.useState<string | null>(null);
  const [isRescheduling, setIsRescheduling] = React.useState(false);
  const [choiceLoadingBookingId, setChoiceLoadingBookingId] = React.useState<string | null>(null);

  const [issueModalBooking, setIssueModalBooking] = React.useState<StudentBooking | null>(null);
  const [issueDescription, setIssueDescription] = React.useState<string>("");
  const [issueError, setIssueError] = React.useState<string | null>(null);
  const [reviewBooking, setReviewBooking] = React.useState<StudentBooking | null>(null);
  const [reviewRating, setReviewRating] = React.useState<number>(5);
  const [reviewBehaviour, setReviewBehaviour] = React.useState<number>(5);
  const [reviewClarity, setReviewClarity] = React.useState<number>(5);
  const [reviewText, setReviewText] = React.useState<string>("");
  const [reviewDisagreement, setReviewDisagreement] = React.useState<string>("");
  const [reviewRecommend, setReviewRecommend] = React.useState<boolean>(true);
  const [submittingReview, setSubmittingReview] = React.useState<boolean>(false);
  const [briefBooking, setBriefBooking] = React.useState<StudentBooking | null>(null);
  const [anonJoinBooking, setAnonJoinBooking] = React.useState<StudentBooking | null>(null);
  const [anonChecks, setAnonChecks] = React.useState({
    incognito: false,
    cameraOff: false,
    tabOnly: false,
  });

  React.useEffect(() => {
    if (initialSelectedId) {
      setActiveFilter("all");
      setSelectedBookingId(initialSelectedId);
    }
  }, [initialSelectedId]);

  const openRescheduleModal = async (booking: StudentBooking) => {
    setRescheduleModalBooking(booking);
    setSelectedSlotId(null);
    setSlotsError(null);
    setOpenSlots([]);
    setSlotsLoading(true);
    try {
      const res = await fetch(`/api/bookings/reschedule?bookingId=${encodeURIComponent(booking.id)}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setSlotsError(json.error || "Could not load mentor's open slots.");
      } else {
        setOpenSlots(Array.isArray(json.openSlots) ? json.openSlots : []);
      }
    } catch {
      setSlotsError("Network error while fetching open mentor slots.");
    } finally {
      setSlotsLoading(false);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (activeFilter === "upcoming" && !["Upcoming", "Ready to Join"].includes(b.status))
      return false;
    if (
      activeFilter === "attention" &&
      !["Needs Decision", "Smart Match In Progress"].includes(b.status)
    )
      return false;
    if (activeFilter === "completed" && b.status !== "Completed") return false;
    if (activeFilter === "cancelled" && b.status !== "Cancelled") return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header & Filter Tabs */}
      <MotionCard className="p-5 sm:p-6 space-y-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
            My Bookings & Smart Match Requests
          </h1>
          <p className="mt-1 text-sm text-[#475569] max-w-3xl">
            Track confirmed sessions, live Smart Match waves, server-authorized meeting links,
            cancellation rules, and 48-hour structured deliverables.
          </p>
        </div>
        <MotionTabs
          layoutId="student-bookings-filter-tabs"
          size="sm"
          value={activeFilter}
          onChange={(tabId) => setActiveFilter(tabId)}
          items={[
            { id: "all", label: `All (${bookings.length})` },
            {
              id: "upcoming",
              label: `Upcoming / Ready (${
                bookings.filter((b) => ["Upcoming", "Ready to Join"].includes(b.status)).length
              })`,
            },
            {
              id: "attention",
              label: `Needs Attention / Matching (${
                bookings.filter((b) =>
                  ["Needs Decision", "Smart Match In Progress"].includes(b.status)
                ).length
              })`,
            },
            {
              id: "completed",
              label: `Completed (${bookings.filter((b) => b.status === "Completed").length})`,
            },
            {
              id: "cancelled",
              label: `Cancelled (${bookings.filter((b) => b.status === "Cancelled").length})`,
            },
          ]}
        />
      </MotionCard>

      {/* Bookings List */}
      {filteredBookings.length === 0 ? (
        <MotionCard className="p-10 text-center space-y-2">
          <Calendar className="h-7 w-7 text-[#475569] mx-auto" />
          <p className="text-sm font-semibold text-[#0F172A]">No bookings in this tab</p>
          <button
            type="button"
            onClick={() => onNavigate("discover")}
            className="tactile tactile-target rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Discover Career Services
          </button>
        </MotionCard>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((b) => {
            const service = getServiceById(b.serviceId);
            const isExpanded = selectedBookingId === b.id;
            return (
              <MotionCard
                key={b.id}
                className={`p-5 ${
                  b.status === "Needs Decision"
                    ? "border-amber-300 ring-2 ring-amber-200/50"
                    : isExpanded
                    ? "border-[#6366F1]"
                    : ""
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-zinc-500">
                        {b.bookingRef}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#5145cd] bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                        {service.id}
                      </span>
                      <h2 className="text-base font-bold text-zinc-900">{service.name}</h2>
                      <StudentStatusBadge
                        label={b.status}
                        tone={
                          b.status === "Ready to Join" || b.status === "Completed"
                            ? "success"
                            : b.status === "Needs Decision"
                            ? "warning"
                            : b.status === "Cancelled"
                            ? "danger"
                            : "info"
                        }
                      />
                      <span className="text-xs text-zinc-500">· {b.mode}</span>
                      {b.pricingMode === "custom_offer" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Custom Offer: {formatPaise(b.finalPaidPaise)}
                        </span>
                      )}
                      {(b.rescheduleCount ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-[#5145cd]">
                          <RefreshCw className="h-3 w-3" />
                          Rescheduled
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-zinc-700">
                      Mentor: <strong className="text-zinc-900">{b.mentorName}</strong>
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-zinc-400" />
                        {b.dateLabel} · {b.timeLabel} ({b.durationMinutes} min)
                      </span>
                      <span className="font-mono tabular-nums">
                        Paid:{" "}
                        <strong className="text-zinc-800">{formatPaise(b.finalPaidPaise)}</strong> (
                        {b.paymentStatus})
                      </span>
                      <span>
                        Deliverable: <strong className="text-zinc-800">{b.reportStatus}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedBookingId(isExpanded ? null : b.id)}
                      className="tactile tactile-target rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F9F9FB] cursor-pointer"
                    >
                      {isExpanded ? "Hide Details" : "Booking Details"}
                    </button>
                    {((["Upcoming", "Ready to Join"].includes(b.status) &&
                      !b.isHeld &&
                      !b.rawStatus?.startsWith("sm_") &&
                      (b.rescheduleCount ?? 0) < 1) ||
                      b.cancellationOutcome === "mentor_cancelled_reschedule_credit") &&
                      onStudentRescheduleBooking && (
                        <button
                          type="button"
                          onClick={() => openRescheduleModal(b)}
                          className="tactile tactile-target inline-flex items-center gap-1.5 rounded-lg border border-[#E6E4FE] bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-[#4F46E5] hover:bg-[#E6E4FE]/70 cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Reschedule Slot
                        </button>
                      )}
                    {["Upcoming", "Ready to Join"].includes(b.status) &&
                      !b.isHeld &&
                      !b.rawStatus?.startsWith("sm_") && (
                        <button
                          type="button"
                          onClick={() => setCancelModalBooking(b)}
                          className="tactile tactile-target rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          Cancel Booking
                        </button>
                      )}
                    {b.isHeld && onCompleteHeldCheckout && (
                      <button
                        type="button"
                        onClick={() => onCompleteHeldCheckout(b)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                      >
                        Complete Payment
                      </button>
                    )}
                    {["Upcoming", "Ready to Join"].includes(b.status) &&
                      !b.isHeld &&
                      !b.rawStatus?.startsWith("sm_") && (
                        <button
                          type="button"
                          onClick={() => setBriefBooking(b)}
                          className={`tactile tactile-target rounded-lg border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                            b.prepBriefStatus === "submitted" ||
                            b.prepBriefStatus === "exception_approved"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                              : "border-indigo-300 bg-indigo-50 text-[#5145cd] hover:bg-indigo-100"
                          }`}
                        >
                          {b.prepBriefStatus === "submitted"
                            ? "Pre-Session Brief Ready"
                            : b.prepBriefStatus === "exception_approved"
                            ? "Brief Exception Active"
                            : "Complete Pre-Session Brief"}
                        </button>
                      )}
                    {!b.isHeld && !b.rawStatus?.startsWith("sm_") && (
                      <button
                        type="button"
                        onClick={() => setSelectedBookingId(b.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-[#6366F1]" />
                        Messages
                      </button>
                    )}
                    {b.joinPermittedByServer && (
                      <button
                        type="button"
                        onClick={() => {
                          if (b.isAnonymousMode) {
                            setAnonChecks({ incognito: false, cameraOff: false, tabOnly: false });
                            setAnonJoinBooking(b);
                            return;
                          }
                          if (onJoinSession) onJoinSession(b);
                          else onJoinSessionToast(b.bookingRef);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <Video className="h-3.5 w-3.5" />
                        Join Session
                      </button>
                    )}
                    {b.reportId && b.reportStatus === "Report delivered" && (
                      <button
                        type="button"
                        onClick={() => onNavigate("reports", b.reportId)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#5145cd] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4035b3] cursor-pointer"
                      >
                        <FileCheck className="h-3.5 w-3.5" />
                        View Report
                      </button>
                    )}
                    {b.status === "Completed" && !b.hasReviewed && onSubmitFeedback && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewBooking(b);
                          setReviewRating(5);
                          setReviewText("");
                          setReviewRecommend(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                      >
                        <Star className="h-3.5 w-3.5 text-amber-600" />
                        Rate Session
                      </button>
                    )}
                  </div>
                </div>

                {/* Active Smart Match Escrow Protection Banner */}
                {b.status === "Smart Match In Progress" && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-950 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-emerald-900">
                        Money 100% Protected in DreamX Escrow ({formatPaise(b.finalPaidPaise)})
                      </span>
                      <span className="font-mono text-[11px] text-emerald-800">
                        Mentors decide: Confirm or Decline
                      </span>
                    </div>
                    {b.issueSummary && (
                      <p className="text-zinc-800 bg-white/80 rounded-lg border border-emerald-200/80 px-3 py-2">
                        <strong>Your Issue Shared:</strong> {b.issueSummary}
                      </p>
                    )}
                    <p className="text-[11px] text-emerald-900">
                      No mentor gets paid until they accept &amp; deliver your session. If unclaimed
                      at 2 hours, you receive a 100% instant refund option.
                    </p>
                  </div>
                )}

                {/* Anonymous Mode Pre-Session Guide */}
                {b.isAnonymousMode && ["Upcoming", "Ready to Join", "Smart Match In Progress"].includes(b.status) && (
                  <div className="mt-4">
                    <AnonymousModeGuide
                      variant="booking"
                      candidateAlias={b.candidateAlias}
                      meetingUrl={b.joinPermittedByServer ? b.meetingUrl : undefined}
                    />
                  </div>
                )}

                {/* Live Refund & Reschedule Status Stepper Bar */}
                <BookingResolutionStepper
                  finalPaidPaise={b.finalPaidPaise}
                  status={b.status}
                  rawStatus={b.rawStatus}
                  paymentStatus={b.paymentStatus}
                  dateLabel={b.dateLabel}
                  timeLabel={b.timeLabel}
                  rescheduleCount={b.rescheduleCount}
                  rescheduledAt={b.rescheduledAt}
                  originalSessionStartIso={b.originalSessionStartIso}
                  cancelledByRole={b.cancelledByRole}
                  cancellationOutcome={b.cancellationOutcome}
                  cancellationReason={b.cancellationReason}
                  refundTracking={b.refundTracking}
                />

                {/* Completed Booking Referral & Milestone Streak Shortcut */}
                {b.status === "Completed" && (
                  <div className="mt-3 rounded-xl border border-[#E6E4FE] bg-gradient-to-r from-[#EEF2FF]/80 to-[#F5F3FF]/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-[#0F172A]">
                      <Gift className="h-3.5 w-3.5 text-[#8B5CF6] shrink-0" />
                      <span>
                        <strong>
                          {bookings.filter((item) => item.status === "Completed").length >= 3
                            ? "Consistency Streak Unlocked!"
                            : bookings.filter((item) => item.status === "Completed").length >= 1
                            ? `Day One Builder · ${
                                bookings.filter((item) => item.status === "Completed").length
                              }/3 Consistency Streak`
                            : "Milestone Unlocked"}
                        </strong>{" "}
                        · Invite Friends — Scratch &amp; Win up to ₹100
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate("referrals")}
                      className="tactile font-bold text-[#6366F1] hover:underline cursor-pointer"
                    >
                      Invite &amp; Scratch →
                    </button>
                  </div>
                )}

                {/* Mentor-Cancelled Explicit Choice Banner */}
                {b.cancelledByRole === "mentor" &&
                  b.cancellationOutcome === "mentor_cancelled_choice_pending" && (
                    <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50/90 p-4 space-y-3">
                      <div className="flex items-start gap-2.5 text-xs text-amber-950">
                        <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">
                            Mentor Cancelled This Session — Your Explicit Choice Is Required
                          </p>
                          <p className="mt-0.5">
                            {b.cancellationReason
                              ? `Mentor note: "${b.cancellationReason}". `
                              : ""}
                            DreamX never auto-reassigns or silently holds your funds. Choose a free
                            replacement slot with {b.mentorName} or take an instant 100% refund of{" "}
                            <strong className="font-mono">{formatPaise(b.finalPaidPaise)}</strong>:
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {onStudentRescheduleBooking && (
                          <button
                            type="button"
                            onClick={() => openRescheduleModal(b)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#5145cd] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4035b3] cursor-pointer"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Pick Free New Slot (₹0 Extra)
                          </button>
                        )}
                        {onChooseMentorCancelledOption && (
                          <button
                            type="button"
                            disabled={choiceLoadingBookingId === b.id}
                            onClick={async () => {
                              setChoiceLoadingBookingId(b.id);
                              try {
                                await onChooseMentorCancelledOption(b.id, "refund");
                              } finally {
                                setChoiceLoadingBookingId(null);
                              }
                            }}
                            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-60 cursor-pointer"
                          >
                            {choiceLoadingBookingId === b.id
                              ? "Initiating Refund..."
                              : `Request 100% Razorpay Refund (${formatPaise(b.finalPaidPaise)})`}
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                {/* 2-Hour Timeout Decision Box */}
                {b.status === "Needs Decision" && b.fallbackAlternativeSlot && (
                  <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50/85 p-4 space-y-3">
                    <div className="flex items-start gap-2.5 text-xs text-amber-950">
                      <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">
                          2-Hour Smart Match Timeout Reached — Explicit Student Choice Required
                        </p>
                        <p className="mt-0.5">
                          Wave 1 and Wave 2 (after 30m) completed without an approved mentor
                          available for your requested window. DreamX never automatically
                          reschedules you—please choose one option below:
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-indigo-200 bg-white p-3.5 flex flex-col justify-between space-y-2.5">
                        <div className="text-xs space-y-0.5">
                          <span className="font-bold text-[#4035b3] block">
                            Option A — Accept Open Alternative Slot
                          </span>
                          <p className="font-semibold text-zinc-900">
                            {b.fallbackAlternativeSlot.mentorName}
                          </p>
                          <p className="text-zinc-600">
                            {b.fallbackAlternativeSlot.dateLabel} ·{" "}
                            {b.fallbackAlternativeSlot.timeLabel}
                          </p>
                          <p className="text-[11px] text-emerald-700">
                            {b.fallbackAlternativeSlot.mentorVerificationLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onChooseFallbackSlot(b.id)}
                          className="w-full rounded-lg bg-[#5145cd] px-3 py-2 text-xs font-semibold text-white hover:bg-[#4035b3]"
                        >
                          Confirm This Open Slot
                        </button>
                      </div>

                      <div className="rounded-xl border border-zinc-200 bg-white p-3.5 flex flex-col justify-between space-y-2.5">
                        <div className="text-xs space-y-0.5">
                          <span className="font-bold text-zinc-900 block">
                            Option B — Request 100% Full Refund
                          </span>
                          <p className="text-zinc-600">
                            Cancel this unmatched request and initiate a full refund of{" "}
                            <strong className="font-mono tabular-nums">
                              {formatPaise(b.finalPaidPaise)}
                            </strong>{" "}
                            to your original payment method.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onChooseFallbackRefund(b.id)}
                          className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                        >
                          Request 100% Full Refund
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-zinc-200/80 grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
                    <div className="lg:col-span-7 space-y-3">
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50/75 p-3.5 space-y-1.5">
                        <p className="font-semibold text-zinc-900">Booking Timeline</p>
                        <ol className="space-y-1.5 border-l-2 border-indigo-200 pl-3">
                          {b.timeline.map((entry, idx) => (
                            <li key={idx}>
                              <p className="font-medium text-zinc-800">{entry.label}</p>
                              <p className="font-mono text-[11px] text-zinc-500">
                                {entry.timestamp}
                              </p>
                            </li>
                          ))}
                        </ol>
                      </div>
                      <div className="rounded-xl border border-zinc-200 bg-white p-3.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Lock className="h-4 w-4 text-[#5145cd]" />
                          <span>
                            {b.joinPermittedByServer
                              ? "Server confirmed your meeting entry authorization (Pre-Session Brief verified)."
                              : b.prepBriefStatus === "pending" && ["Upcoming", "Ready to Join"].includes(b.status)
                              ? "Complete your Zero-Waste Pre-Session Brief (or request an exception) to unlock Meet entry at T-10m."
                              : "Join Session button unlocks at T-10m only when authorized by the backend."}
                          </span>
                        </div>
                      </div>
                      {!b.isHeld && !b.rawStatus?.startsWith("sm_") && (
                        <BookingChatDrawer
                          bookingId={b.id}
                          viewerRole="student"
                          onTasksExtracted={onRefreshBookings}
                        />
                      )}
                    </div>

                    <div className="lg:col-span-5 space-y-3">
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50/75 p-3.5 space-y-1">
                        <p className="font-semibold text-zinc-900">Payment Breakdown</p>
                        <div className="flex justify-between text-zinc-600">
                          <span>Listed Price</span>
                          <span className="font-mono tabular-nums">
                            {formatPaise(b.listedPricePaise)}
                          </span>
                        </div>
                        <div className="flex justify-between text-emerald-700">
                          <span>Discount ({b.appliedDiscountLabel})</span>
                          <span className="font-mono tabular-nums">
                            -{formatPaise(b.discountPaise)}
                          </span>
                        </div>
                        <div className="flex justify-between font-bold text-zinc-900 pt-1 border-t border-zinc-200">
                          <span>Total Paid</span>
                          <span className="font-mono tabular-nums">
                            {formatPaise(b.finalPaidPaise)}
                          </span>
                        </div>
                      </div>

                      {["Upcoming", "Ready to Join", "Smart Match In Progress"].includes(
                        b.status
                      ) && !b.isHeld && (
                        <div className="flex flex-col sm:flex-row gap-2">
                          {(b.rescheduleCount ?? 0) < 1 && onStudentRescheduleBooking && (
                            <button
                              type="button"
                              onClick={() => openRescheduleModal(b)}
                              className="flex-1 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-semibold text-[#5145cd] hover:bg-indigo-100 cursor-pointer"
                            >
                              Reschedule Slot
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setCancelModalBooking(b)}
                            className="flex-1 rounded-xl border border-rose-200 bg-rose-50/60 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            Cancel / Refund Rule
                          </button>
                        </div>
                      )}

                      {b.status === "Completed" && !b.complaintSubmitted && (
                        <button
                          type="button"
                          onClick={() => {
                            setIssueModalBooking(b);
                            setIssueDescription("");
                            setIssueError(null);
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                        >
                          <MessageSquareWarning className="h-3.5 w-3.5 text-amber-600" />
                          Report Post-Session Issue (48h Window)
                        </button>
                      )}

                      {b.complaintSubmitted && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-950">
                          <strong>Issue Submitted ({b.complaintSubmitted.submittedAt}):</strong>{" "}
                          {b.complaintSubmitted.status}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </MotionCard>
            );
          })}
        </div>
      )}

      {/* Pre-Cancellation Policy Alert Modal */}
      <StudentModal
        open={!!cancelModalBooking}
        onClose={() => {
          if (!isCancelling) setCancelModalBooking(null);
        }}
        title={
          cancelModalBooking
            ? `Cancel Booking ${cancelModalBooking.bookingRef}`
            : "Cancel Booking"
        }
        subtitle="Review exact refund & slot consequences before confirming cancellation."
        footer={
          cancelModalBooking && (
            <>
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => setCancelModalBooking(null)}
                className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 cursor-pointer"
              >
                Keep Booking
              </button>
              {(cancelModalBooking.rescheduleCount ?? 0) < 1 &&
                onStudentRescheduleBooking &&
                (cancelModalBooking.hoursUntilSession ?? 2) >= 1 && (
                  <button
                    type="button"
                    disabled={isCancelling}
                    onClick={() => {
                      const target = cancelModalBooking;
                      setCancelModalBooking(null);
                      void openRescheduleModal(target);
                    }}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-[#5145cd] hover:bg-indigo-100 cursor-pointer"
                  >
                    Reschedule Instead (Free)
                  </button>
                )}
              <button
                type="button"
                disabled={isCancelling}
                onClick={async () => {
                  setIsCancelling(true);
                  try {
                    await onStudentCancelBooking(cancelModalBooking.id);
                    setCancelModalBooking(null);
                  } finally {
                    setIsCancelling(false);
                  }
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {isCancelling
                  ? "Cancelling..."
                  : (cancelModalBooking.hoursUntilSession ?? 2) >= 1
                  ? "Confirm Cancel (100% Refund)"
                  : "Confirm Late Cancel (₹0 Refund)"}
              </button>
            </>
          )
        }
      >
        {cancelModalBooking && (
          <div className="space-y-3 text-xs sm:text-sm">
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>{cancelModalBooking.mentorName}</strong> · {cancelModalBooking.dateLabel} at{" "}
                {cancelModalBooking.timeLabel}
              </span>
              <span className="font-mono font-bold text-zinc-900">
                Paid: {formatPaise(cancelModalBooking.finalPaidPaise)}
              </span>
            </div>

            {(cancelModalBooking.hoursUntilSession ?? 2) >= 1 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">Eligible for 100% Full Refund (1+ Hour Prior Rule)</p>
                  <p>
                    Cancelling now frees the mentor slot and automatically triggers a{" "}
                    <strong>100% refund of {formatPaise(cancelModalBooking.finalPaidPaise)}</strong>{" "}
                    to your original payment method. Bank/UPI settlement completes in 5–7 business
                    days and is tracked on your booking card.
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-950 flex items-start gap-2.5">
                <ShieldAlert className="h-4 w-4 text-rose-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">
                    Within 1 Hour of Session Start — ₹0 Automatic Refund Policy
                  </p>
                  <p>
                    Because your session begins in less than 1 hour, cancelling releases the slot
                    with <strong>0% automatic refund (₹0 returned)</strong>. For genuine documented
                    emergencies, keep or cancel this booking and raise a Support exception ticket.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </StudentModal>

      {/* Pre-Reschedule Policy Alert & Slot Picker Modal */}
      <StudentModal
        open={!!rescheduleModalBooking}
        onClose={() => {
          if (!isRescheduling) setRescheduleModalBooking(null);
        }}
        title={
          rescheduleModalBooking
            ? `Reschedule Session ${rescheduleModalBooking.bookingRef}`
            : "Reschedule Session"
        }
        subtitle="Move your booking to another open IST slot at ₹0 additional fee."
        footer={
          rescheduleModalBooking && (
            <>
              <button
                type="button"
                disabled={isRescheduling}
                onClick={() => setRescheduleModalBooking(null)}
                className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 cursor-pointer"
              >
                Keep Current Slot
              </button>
              <button
                type="button"
                disabled={
                  isRescheduling ||
                  !selectedSlotId ||
                  !onStudentRescheduleBooking ||
                  ((rescheduleModalBooking.hoursUntilSession ?? 2) < 1 &&
                    rescheduleModalBooking.cancellationOutcome !==
                      "mentor_cancelled_choice_pending" &&
                    rescheduleModalBooking.cancellationOutcome !==
                      "mentor_cancelled_reschedule_credit")
                }
                onClick={async () => {
                  if (!rescheduleModalBooking || !selectedSlotId || !onStudentRescheduleBooking) {
                    return;
                  }
                  const chosen = openSlots.find((s) => s.id === selectedSlotId);
                  if (!chosen?.sessionStartIso || !chosen?.sessionEndIso) {
                    setSlotsError("Selected slot is missing schedule timestamps. Pick another.");
                    return;
                  }
                  setIsRescheduling(true);
                  setSlotsError(null);
                  try {
                    const result = await onStudentRescheduleBooking(
                      rescheduleModalBooking.id,
                      chosen.sessionStartIso,
                      chosen.sessionEndIso,
                      chosen.availabilitySlotId
                    );
                    if (result.ok) {
                      setRescheduleModalBooking(null);
                    } else if (result.error) {
                      setSlotsError(result.error);
                    }
                  } finally {
                    setIsRescheduling(false);
                  }
                }}
                className="rounded-lg bg-[#5145cd] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4035b3] disabled:opacity-50 cursor-pointer"
              >
                {isRescheduling ? "Locking New Slot..." : "Confirm Reschedule (₹0 Extra)"}
              </button>
            </>
          )
        }
      >
        {rescheduleModalBooking && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/75 p-3.5 text-indigo-950 flex items-start gap-2.5">
              <HelpCircle className="h-4 w-4 text-[#5145cd] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Reschedule Terms (1-Hour Policy)</p>
                <ul className="list-disc pl-4 space-y-0.5 text-indigo-900">
                  <li>
                    <strong>Free 1-Time Reschedule:</strong> Uses your 1 free reschedule allowance
                    (₹0 extra fee; your {formatPaise(rescheduleModalBooking.finalPaidPaise)} payment
                    transfers directly).
                  </li>
                  <li>
                    <strong>1-Hour Cutoff:</strong> Available up to 1 hour before session start (or
                    anytime after a mentor-initiated cancellation).
                  </li>
                  <li>
                    Your current slot (<strong>{rescheduleModalBooking.dateLabel} · {rescheduleModalBooking.timeLabel}</strong>) releases immediately once confirmed.
                  </li>
                </ul>
              </div>
            </div>

            {(rescheduleModalBooking.hoursUntilSession ?? 2) < 1 &&
              rescheduleModalBooking.cancellationOutcome !== "mentor_cancelled_choice_pending" &&
              rescheduleModalBooking.cancellationOutcome !==
                "mentor_cancelled_reschedule_credit" && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950 font-semibold">
                  Automatic rescheduling is closed within 1 hour of the session start time.
                </div>
              )}

            {slotsLoading ? (
              <div className="py-6 text-center text-zinc-500">
                Loading live open IST slots for {rescheduleModalBooking.mentorName}...
              </div>
            ) : slotsError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700 font-medium">
                {slotsError}
              </div>
            ) : openSlots.length === 0 ? (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-center text-zinc-600">
                No open upcoming slots found for {rescheduleModalBooking.mentorName}. You can cancel
                for a full 100% refund (&ge; 1h prior) and book another verified mentor.
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto overflow-x-hidden p-1">
                <p className="font-semibold text-zinc-900">Select New IST Slot:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {openSlots.map((slot) => {
                    const isSelected = selectedSlotId === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setSelectedSlotId(slot.id)}
                        className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                          isSelected
                            ? "border-[#5145cd] bg-indigo-50 ring-2 ring-[#5145cd]/20"
                            : "border-zinc-200 bg-white hover:border-zinc-300"
                        }`}
                      >
                        <p className="font-bold text-zinc-900">{slot.dateLabel}</p>
                        <p className="text-zinc-600 mt-0.5">{slot.timeLabel}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </StudentModal>

      {/* Post-Session Issue Modal */}
      <StudentModal
        open={!!issueModalBooking}
        onClose={() => setIssueModalBooking(null)}
        title="Report Post-Session Quality Issue (Within 48h Window)"
        subtitle="Substantiated issues under the published policy receive an 80% refund (PRD 12.1)."
        footer={
          <>
            <button
              type="button"
              onClick={() => setIssueModalBooking(null)}
              className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="student-issue-form"
              className="rounded-lg bg-[#5145cd] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4035b3]"
            >
              Submit Issue for Review
            </button>
          </>
        }
      >
        <form
          id="student-issue-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (issueModalBooking) {
              if (issueDescription.trim().length < 15) {
                setIssueError(
                  "Please describe the session issue (at least 15 characters) so Operations can review attendance and scope evidence."
                );
                return;
              }
              onSubmitPostSessionIssue(issueModalBooking.id, issueDescription.trim());
              setIssueModalBooking(null);
              setIssueDescription("");
              setIssueError(null);
            }
          }}
          className="space-y-3 text-xs"
        >
          <p className="text-zinc-600">
            Operations reviews attendance timestamps, approved service scope, and deliverable
            evidence. No session recording is stored by default.
          </p>
          <textarea
            rows={4}
            value={issueDescription}
            onChange={(e) => {
              setIssueDescription(e.target.value);
              if (issueError) setIssueError(null);
            }}
            placeholder="Describe what fell short of the stated service scope or technical disruption..."
            className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#5145cd]"
          />
          {issueError && <p className="font-semibold text-rose-600">{issueError}</p>}
        </form>
      </StudentModal>

      {/* Post-Session Rating & Review Modal */}
      {onSubmitFeedback && (
        <StudentModal
          open={!!reviewBooking}
          onClose={() => setReviewBooking(null)}
          title={
            reviewBooking
              ? `Rate Session ${reviewBooking.bookingRef}`
              : "Rate Mentor Session"
          }
          subtitle="Blind Two-Way Isolation: Your mentor only sees this rating after publishing their Verdict & Report."
          footer={
            <>
              <button
                type="button"
                onClick={() => setReviewBooking(null)}
                className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingReview || !reviewBooking}
                onClick={async () => {
                  if (!reviewBooking) return;
                  setSubmittingReview(true);
                  try {
                    await onSubmitFeedback(
                      reviewBooking.id,
                      reviewRating,
                      reviewText.trim(),
                      reviewRecommend,
                      {
                        behaviourRating: reviewBehaviour,
                        clarityRating: reviewClarity,
                        disagreementNote: reviewDisagreement.trim() || undefined,
                      }
                    );
                    setReviewBooking(null);
                  } finally {
                    setSubmittingReview(false);
                  }
                }}
                className="rounded-lg bg-[#5145cd] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4035b3] disabled:opacity-60 cursor-pointer"
              >
                {submittingReview ? "Submitting..." : "Submit Verified Review"}
              </button>
            </>
          }
        >
          <div className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <span className="font-bold text-zinc-900 block">Overall Experience Rating (1 to 5 Stars)</span>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setReviewRating(num)}
                    className={`px-3 py-1.5 rounded-lg border font-mono font-bold flex items-center gap-1 cursor-pointer ${
                      reviewRating >= num
                        ? "bg-amber-100 border-amber-400 text-amber-900"
                        : "bg-white border-zinc-300 text-zinc-500"
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" /> {num}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-zinc-800 block mb-1">
                  Mentor Behaviour &amp; Empathy
                </label>
                <select
                  value={reviewBehaviour}
                  onChange={(e) => setReviewBehaviour(Number(e.target.value))}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} / 5</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-zinc-800 block mb-1">
                  Feedback Clarity &amp; Depth
                </label>
                <select
                  value={reviewClarity}
                  onChange={(e) => setReviewClarity(Number(e.target.value))}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} / 5</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-zinc-900 block">Session Review (Optional)</label>
              <textarea
                rows={3}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Share specific, constructive feedback about mentor depth, preparation, and actionability..."
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-800 block">
                Respectful Disagreement / Calibration Note (Optional — Private to Quality Desk)
              </label>
              <input
                type="text"
                value={reviewDisagreement}
                onChange={(e) => setReviewDisagreement(e.target.value)}
                placeholder="If you felt a score missed context, share specifics here..."
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={reviewRecommend}
                onChange={(e) => setReviewRecommend(e.target.checked)}
                className="accent-[#5145cd]"
              />
              I would recommend this mentor to other candidates
            </label>
          </div>
        </StudentModal>
      )}

      {briefBooking && (
        <PrepBriefModal
          open={!!briefBooking}
          onClose={() => setBriefBooking(null)}
          bookingId={briefBooking.id}
          bookingRef={briefBooking.bookingRef}
          serviceCode={briefBooking.serviceId}
          isAnonymousMode={briefBooking.isAnonymousMode}
          candidateAlias={briefBooking.candidateAlias}
          initialBrief={briefBooking.prepBrief}
          onSaved={async () => {
            if (onRefreshBookings) await onRefreshBookings();
          }}
        />
      )}

      {anonJoinBooking && (
        <StudentModal
          open={!!anonJoinBooking}
          onClose={() => setAnonJoinBooking(null)}
          title={`Anonymous Safe-Join Gate · ${anonJoinBooking.bookingRef}`}
          subtitle="Verify these 3 precautions before opening Google Meet so your Google profile never reveals your real name."
          footer={
            <>
              <button
                type="button"
                onClick={() => setAnonJoinBooking(null)}
                className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!anonChecks.incognito || !anonChecks.cameraOff || !anonChecks.tabOnly}
                onClick={() => {
                  const target = anonJoinBooking;
                  setAnonJoinBooking(null);
                  if (onJoinSession) onJoinSession(target);
                  else onJoinSessionToast(target.bookingRef);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                <Video className="h-3.5 w-3.5" />
                Confirm &amp; Launch Session
              </button>
            </>
          }
        >
          <div className="space-y-4 text-xs">
            <AnonymousModeGuide
              variant="brief"
              candidateAlias={anonJoinBooking.candidateAlias}
              meetingUrl={anonJoinBooking.meetingUrl}
              compact
            />

            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-2.5">
              <p className="font-bold text-zinc-900">Quick Safety Check (Required to Join):</p>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonChecks.incognito}
                  onChange={(e) =>
                    setAnonChecks((p) => ({ ...p, incognito: e.target.checked }))
                  }
                  className="mt-0.5 accent-[#6366F1]"
                />
                <span>
                  I copied the Meet link for an <strong>Incognito / Private window</strong> (or signed into an alias Google account).
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonChecks.cameraOff}
                  onChange={(e) =>
                    setAnonChecks((p) => ({ ...p, cameraOff: e.target.checked }))
                  }
                  className="mt-0.5 accent-[#6366F1]"
                />
                <span>
                  I will keep my <strong>Camera OFF</strong> during the session.
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonChecks.tabOnly}
                  onChange={(e) =>
                    setAnonChecks((p) => ({ ...p, tabOnly: e.target.checked }))
                  }
                  className="mt-0.5 accent-[#6366F1]"
                />
                <span>
                  If sharing my screen, I will share <strong>only a single Incognito tab</strong> (not my whole screen).
                </span>
              </label>
            </div>
          </div>
        </StudentModal>
      )}
    </div>
  );
}
