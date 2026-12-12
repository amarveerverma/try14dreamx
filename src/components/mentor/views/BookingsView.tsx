"use client";

import * as React from "react";
import {
  Search,
  AlertTriangle,
  Video,
  CalendarCheck,
  RefreshCw,
} from "lucide-react";
import { BookingResolutionStepper } from "@/components/bookings/BookingResolutionStepper";
import { CandidateArtifactsBar } from "../CandidateArtifactsBar";
import { MentorBooking, getServiceById, formatINR } from "../types";
import { StatusBadge } from "../StatusBadge";
import { MentorModal } from "../MentorModal";
import { MotionTabs } from "@/components/ui/motion";

interface BookingsViewProps {
  bookings: MentorBooking[];
  initialSelectedBookingId?: string;
  onNavigate: (route: string, recordId?: string) => void;
  onMentorCancelBooking: (bookingId: string, reason: string) => void;
}

export function BookingsView({
  bookings,
  initialSelectedBookingId,
  onNavigate,
  onMentorCancelBooking,
}: BookingsViewProps) {
  const [activeFilter, setActiveFilter] = React.useState<
    "all" | "upcoming" | "completed" | "cancelled"
  >("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedBookingId, setSelectedBookingId] = React.useState<string>(
    initialSelectedBookingId || bookings[0]?.id || ""
  );

  const [cancelModalOpen, setCancelModalOpen] = React.useState(false);
  const [cancelReason, setCancelReason] = React.useState("");
  const [cancelError, setCancelError] = React.useState<string | null>(null);

  const filteredBookings = bookings.filter((b) => {
    if (
      activeFilter === "upcoming" &&
      b.status !== "Ready to Join" &&
      b.status !== "Confirmed"
    ) {
      return false;
    }
    if (activeFilter === "completed" && b.status !== "Completed") return false;
    if (activeFilter === "cancelled" && b.status !== "Cancelled") return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const service = getServiceById(b.serviceId);
      return (
        b.bookingRef.toLowerCase().includes(q) ||
        b.studentName.toLowerCase().includes(q) ||
        service.name.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const selectedBooking =
    bookings.find((b) => b.id === selectedBookingId) || filteredBookings[0];

  const selectedGrossPaise = selectedBooking
    ? selectedBooking.amountPaise ??
      getServiceById(selectedBooking.serviceId).listPricePaise
    : 0;
  const selectedNetPaise = Math.round(selectedGrossPaise * 0.8);

  return (
    <div className="space-y-5">
      {/* 1. Compact Header Row (Stitch 06_bookings) */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
          Bookings &amp; Preparation
        </h1>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <MotionTabs
            layoutId="mentor-bookings-filter-tabs"
            size="sm"
            value={activeFilter}
            onChange={(id) => setActiveFilter(id as typeof activeFilter)}
            items={[
              { id: "all", label: `All (${bookings.length})` },
              { id: "upcoming", label: "Upcoming" },
              { id: "completed", label: "Completed" },
              { id: "cancelled", label: "Cancelled" },
            ]}
          />

          <div className="relative sm:w-64">
            <Search className="h-3.5 w-3.5 text-[#73737C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Booking Ref, Student, SKU..."
              className="w-full h-9 rounded-full border border-[#E7E7EB] bg-white pl-8 pr-3 text-xs text-[#18181B] focus:border-[#5145CD] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 2. Split Screen: Left Queue (5) + Right Detail (7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-2.5">
          {filteredBookings.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#73737C] bg-white rounded-2xl border border-[#E7E7EB]">
              No bookings match this filter.
            </div>
          ) : (
            filteredBookings.map((b) => {
              const service = getServiceById(b.serviceId);
              const isSelected = selectedBooking?.id === b.id;

              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBookingId(b.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? "bg-white border-2 border-[#5145CD] shadow-2xs"
                      : "bg-white border-[#E7E7EB] hover:border-[#C7D2FE]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-xs text-[#18181B] leading-snug">
                      <span className="font-mono text-[#3828B5] mr-1.5">
                        {b.bookingRef}
                      </span>
                      • {service.name} ({b.serviceId})
                    </div>
                    <StatusBadge
                      label={b.status}
                      tone={
                        b.status === "Ready to Join"
                          ? "success"
                          : b.status === "Confirmed"
                          ? "info"
                          : b.status === "Completed"
                          ? "neutral"
                          : "danger"
                      }
                      size="sm"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#73737C]">
                    <span className="flex items-center gap-1.5 font-medium text-[#18181B]">
                      <span>{b.studentName}</span>
                      {(b.rescheduleCount ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#3828B5]">
                          <RefreshCw className="h-2.5 w-2.5" />
                          Rescheduled
                        </span>
                      )}
                    </span>
                    <span className="font-mono tabular-nums">
                      {b.scheduledDate} · {b.scheduledTime}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail Workbench */}
        {selectedBooking ? (
          <div className="lg:col-span-7 rounded-2xl border border-[#E7E7EB] bg-white p-5 sm:p-6 space-y-5">
            {/* Header + Split + CTAs */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E7E7EB]">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[#18181B]">
                  {selectedBooking.bookingRef} • {selectedBooking.serviceId}{" "}
                  {getServiceById(selectedBooking.serviceId).name}
                </h2>
                <p className="text-xs font-mono text-[#73737C] tabular-nums">
                  Gross {formatINR(selectedGrossPaise)} •{" "}
                  <strong className="text-[#16834A]">
                    Mentor Net (80%): {formatINR(selectedNetPaise)}
                  </strong>{" "}
                  • {selectedBooking.bookingMode} Booking
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {(selectedBooking.status === "Ready to Join" ||
                  selectedBooking.status === "Confirmed") && (
                  <button
                    type="button"
                    onClick={() => onNavigate("sessions", selectedBooking.id)}
                    className="tactile px-4 py-2 rounded-xl bg-[#5145CD] hover:bg-[#3828B5] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Open Live Console →</span>
                  </button>
                )}

                {selectedBooking.status === "Confirmed" && (
                  <button
                    type="button"
                    onClick={() => {
                      setCancelReason("");
                      setCancelError(null);
                      setCancelModalOpen(true);
                    }}
                    className="tactile px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-[#BA1A1A] hover:bg-rose-50 text-xs font-bold cursor-pointer"
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
            </div>

            {/* Candidate Career Artifacts */}
            <div className="space-y-2 text-xs">
              <span className="font-bold text-[#18181B] block">
                Candidate Career Artifacts (Unlocked Upon Confirmation)
              </span>
              <CandidateArtifactsBar
                bookingId={selectedBooking.id}
                hasResume={
                  selectedBooking.hasResume ||
                  selectedBooking.authorizedDocuments.length > 0
                }
                linkedinUrl={selectedBooking.studentLinkedinUrl}
                githubUrl={selectedBooking.studentGithubUrl}
                portfolioUrl={selectedBooking.studentPortfolioUrl}
                resumeLabel={
                  selectedBooking.authorizedDocuments[0]?.title
                    ? `Open ${selectedBooking.authorizedDocuments[0].title}`
                    : "View Resume PDF"
                }
              />
            </div>

            {/* Meet Gate & Pre-Brief Box */}
            <div className="rounded-xl border border-[#C7D2FE] bg-[#F5F3FF]/50 p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-[#16834A]">
                  {selectedBooking.status === "Ready to Join"
                    ? "Meet Gate T-10m: Unlocked ✓"
                    : `Scheduled: ${selectedBooking.scheduledDate} · ${selectedBooking.scheduledTime} IST`}
                </span>
                <span className="text-[#73737C]">
                  Target Role:{" "}
                  <strong className="text-[#18181B]">
                    {selectedBooking.targetRole || selectedBooking.targetDomain}
                  </strong>
                </span>
              </div>

              {selectedBooking.prepBrief?.topQuestions &&
              selectedBooking.prepBrief.topQuestions.length > 0 ? (
                <div className="space-y-1">
                  <div className="font-bold text-[#18181B]">Top Candidate Questions</div>
                  <ol className="list-decimal pl-4 space-y-1 text-[#18181B]">
                    {selectedBooking.prepBrief.topQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ol>
                </div>
              ) : (
                <div>
                  <div className="font-bold text-[#18181B] mb-0.5">Student Objective</div>
                  <p className="text-[#18181B] leading-relaxed">
                    {selectedBooking.sessionGoal?.trim() ||
                      "No specific objective notes provided by candidate."}
                  </p>
                </div>
              )}
            </div>

            {/* 4-Step Resolution Stepper */}
            <BookingResolutionStepper
              finalPaidPaise={selectedGrossPaise}
              status={selectedBooking.status}
              rawStatus={selectedBooking.rawStatus}
              paymentStatus={selectedBooking.paymentStatus}
              dateLabel={selectedBooking.scheduledDate}
              timeLabel={selectedBooking.scheduledTime}
              rescheduleCount={selectedBooking.rescheduleCount}
              rescheduledAt={selectedBooking.rescheduledAt}
              originalSessionStartIso={selectedBooking.originalSessionStartIso}
              cancelledByRole={selectedBooking.cancelledByRole}
              cancellationOutcome={selectedBooking.cancellationOutcome}
              cancellationReason={selectedBooking.cancellationReason}
              refundTracking={selectedBooking.refundTracking}
            />

            {/* Audit Trail */}
            <div className="space-y-1.5 text-xs pt-2 border-t border-[#E7E7EB]">
              <span className="font-bold text-[#18181B]">Booking Audit Trail</span>
              <div className="space-y-1">
                {selectedBooking.timeline.map((ev, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-[#73737C] text-[11px]">
                    <span className="font-mono shrink-0">{ev.timestamp}:</span>
                    <span>{ev.event}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-7 rounded-2xl border border-[#E7E7EB] bg-white p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#5145CD] mx-auto">
              <CalendarCheck className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#18181B]">
              {bookings.length === 0
                ? "Ready for Dispatch & Direct Bookings"
                : "Select a Booking to View Details"}
            </h3>
            <p className="text-xs text-[#73737C] max-w-md mx-auto leading-relaxed">
              {bookings.length === 0
                ? "Your mentor profile is calibrated and active. Incoming Smart Match claims or Direct Bookings appear here."
                : "Choose any session from the left queue to inspect candidate artifacts, pre-briefs, and resolution status."}
            </p>
          </div>
        )}
      </div>

      {/* Cancel Booking Modal */}
      <MentorModal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel Confirmed Booking"
        subtitle="Operational action compliant with student-protection rules (PRD §12.2)."
        footer={
          <>
            <button
              type="button"
              onClick={() => setCancelModalOpen(false)}
              className="tactile rounded-xl border border-[#E7E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#F7F7F8] cursor-pointer"
            >
              Keep Booking
            </button>
            <button
              type="button"
              onClick={() => {
                if (!cancelReason.trim()) {
                  setCancelError("Please state an operational reason for cancellation.");
                  return;
                }
                if (selectedBooking) {
                  onMentorCancelBooking(selectedBooking.id, cancelReason.trim());
                  setCancelModalOpen(false);
                }
              }}
              className="tactile rounded-xl bg-[#BA1A1A] px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer"
            >
              Confirm Cancellation
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1">
            <span className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#A7670B]" />
              Student-Protection Notice (PRD §12.2):
            </span>
            <p className="leading-relaxed">
              When a mentor initiates cancellation, the student is immediately notified and given the exclusive choice between an alternate open slot or an immediate 100% refund.
            </p>
          </div>

          <div>
            <label className="block font-semibold text-[#18181B] mb-1">
              Operational Reason (Recorded in Mentor Audit Ledger):
            </label>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => {
                setCancelReason(e.target.value);
                if (cancelError) setCancelError(null);
              }}
              placeholder="e.g. Unplanned critical production on-call escalation overlapping scheduled window..."
              className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3 text-xs text-[#18181B] focus:bg-white focus:outline-none focus:border-[#5145CD]"
            />
            {cancelError && (
              <p className="mt-1 text-xs font-medium text-[#BA1A1A]">{cancelError}</p>
            )}
          </div>
        </div>
      </MentorModal>
    </div>
  );
}
