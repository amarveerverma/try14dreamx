"use client";

import * as React from "react";
import {
  Calendar,
  Clock,
  Search,
  User,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Video,
  XCircle,
  CalendarCheck,
  RefreshCw,
} from "lucide-react";
import { BookingResolutionStepper } from "@/components/bookings/BookingResolutionStepper";
import { CandidateArtifactsBar } from "../CandidateArtifactsBar";
import { MentorBooking, getServiceById, formatINR } from "../types";
import { StatusBadge } from "../StatusBadge";
import { MentorModal } from "../MentorModal";
import { MotionCard, MotionTabs } from "@/components/ui/motion";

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
  const [activeFilter, setActiveFilter] = React.useState<"all" | "upcoming" | "completed" | "cancelled">("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedBookingId, setSelectedBookingId] = React.useState<string>(
    initialSelectedBookingId || bookings[0]?.id || ""
  );

  // Cancellation modal state
  const [cancelModalOpen, setCancelModalOpen] = React.useState(false);
  const [cancelReason, setCancelReason] = React.useState("");
  const [cancelError, setCancelError] = React.useState<string | null>(null);

  const filteredBookings = bookings.filter((b) => {
    if (activeFilter === "upcoming" && b.status !== "Ready to Join" && b.status !== "Confirmed") {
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

  const selectedBooking = bookings.find((b) => b.id === selectedBookingId) || filteredBookings[0];

  return (
    <div className="space-y-6">
      {/* 1. Top Header */}
      <MotionCard className="rounded-2xl border border-[#E7E7EB] bg-white p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
              Mentor Committed Bookings
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#73737C] max-w-3xl leading-relaxed">
              Committed 1:1 sessions with student escrow protection. Server-authorized rooms unlock 10 minutes prior to scheduled start times.
            </p>
          </div>

          <MotionTabs
            layoutId="mentor-bookings-filter-tabs"
            size="sm"
            value={activeFilter}
            onChange={(id) => setActiveFilter(id as typeof activeFilter)}
            items={[
              { id: "all", label: `All (${bookings.length})` },
              { id: "upcoming", label: "Upcoming / Active" },
              { id: "completed", label: "Completed" },
              { id: "cancelled", label: "Cancelled" },
            ]}
          />
        </div>

        <div className="mt-4 relative max-w-md">
          <Search className="h-4 w-4 text-[#73737C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ref, student, service..."
            className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] pl-9 pr-3 py-1.5 text-xs text-[#18181B] focus:border-[#5145CD] focus:bg-white focus:outline-none"
          />
        </div>
      </MotionCard>

      {/* 2. Split Screen: List on Left, Detail on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          {filteredBookings.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#73737C] bg-white rounded-2xl border border-[#E7E7EB]">
              No bookings match this filter.
            </div>
          ) : (
            filteredBookings.map((b) => {
              const service = getServiceById(b.serviceId);
              const isSelected = selectedBooking?.id === b.id;

              return (
                <div
                  key={b.id}
                  onClick={() => setSelectedBookingId(b.id)}
                  className={`tactile p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? "bg-white border-[#5145CD] shadow-sm ring-2 ring-[#5145CD]/15"
                      : "bg-white border-[#E7E7EB] hover:border-[#C7D2FE]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-xs font-bold text-[#3828B5] bg-[#EEF2FF] px-2 py-0.5 rounded-md border border-[#C7D2FE]">
                        {b.bookingRef}
                      </span>
                      {(b.rescheduleCount ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-semibold text-[#3828B5]">
                          <RefreshCw className="h-2.5 w-2.5" />
                          Rescheduled
                        </span>
                      )}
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

                  <div>
                    <h3 className="text-xs font-bold text-[#18181B]">{service.name}</h3>
                    <p className="text-xs text-[#73737C] font-medium">{b.studentName}</p>
                    <p className="text-[11px] font-mono tabular-nums text-[#73737C] mt-1">
                      {b.scheduledDate} · {b.scheduledTime}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Detail Drawer (7 cols) */}
        {selectedBooking ? (
          <MotionCard className="lg:col-span-7 rounded-2xl border border-[#E7E7EB] bg-white p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E7E7EB]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#3828B5]">{selectedBooking.bookingRef}</span>
                  <span className="text-xs text-[#73737C]">•</span>
                  <span className="text-xs font-semibold text-[#73737C]">{selectedBooking.bookingMode} Booking</span>
                  {(selectedBooking.rescheduleCount ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-semibold text-[#3828B5]">
                      <RefreshCw className="h-3 w-3" />
                      Rescheduled by Student
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-[#18181B] mt-0.5">
                  {getServiceById(selectedBooking.serviceId).name}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {selectedBooking.status === "Ready to Join" || selectedBooking.status === "Confirmed" ? (
                  <button
                    type="button"
                    onClick={() => onNavigate("sessions", selectedBooking.id)}
                    className="tactile tactile-target px-4 py-2 rounded-xl bg-[#5145CD] hover:bg-[#3828B5] text-white text-xs font-bold transition-all shadow-xs shadow-[#5145CD]/25 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Enter Console</span>
                  </button>
                ) : null}

                {selectedBooking.status === "Confirmed" && (
                  <button
                    type="button"
                    onClick={() => {
                      setCancelReason("");
                      setCancelError(null);
                      setCancelModalOpen(true);
                    }}
                    className="tactile tactile-target px-3 py-2 rounded-xl bg-white border border-rose-200 text-[#BA1A1A] hover:bg-rose-50 text-xs font-bold transition-all cursor-pointer"
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
            </div>

            {/* Live Cancellation / Reschedule / Refund Status Stepper */}
            <BookingResolutionStepper
              finalPaidPaise={
                selectedBooking.amountPaise ??
                getServiceById(selectedBooking.serviceId).listPricePaise
              }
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

            {/* Session Time & Student Profile Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] space-y-1">
                <span className="text-[#73737C] font-semibold block">Scheduled IST Window:</span>
                <p className="font-bold font-mono tabular-nums text-[#18181B] text-sm">
                  {selectedBooking.scheduledDate} · {selectedBooking.scheduledTime}
                </p>
                <p className="text-[11px] text-[#73737C] font-mono">
                  {selectedBooking.durationMinutes} Minutes (Rubric Debrief Included)
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] space-y-1">
                <span className="text-[#73737C] font-semibold block">Candidate Context:</span>
                <p className="font-bold text-[#18181B]">{selectedBooking.studentName}</p>
                <p className="text-[11px] text-[#73737C]">
                  {selectedBooking.targetRole} · {selectedBooking.targetDomain} ({selectedBooking.studentSegment})
                </p>
              </div>
            </div>

            {/* Student Goal */}
            <div className="space-y-1 text-xs">
              <span className="font-bold text-[#18181B]">Student Objective:</span>
              <p className="p-3 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] text-[#18181B] leading-relaxed">
                {selectedBooking.sessionGoal?.trim() || "No specific objective notes provided by candidate."}
              </p>
            </div>

            {/* Candidate Profile Links & Authorized Resume */}
            <div className="space-y-2 text-xs">
              <span className="font-bold text-[#18181B]">
                Candidate Links &amp; Authorized Session Artifacts:
              </span>
              <CandidateArtifactsBar
                bookingId={selectedBooking.id}
                hasResume={
                  selectedBooking.hasResume || selectedBooking.authorizedDocuments.length > 0
                }
                linkedinUrl={selectedBooking.studentLinkedinUrl}
                githubUrl={selectedBooking.studentGithubUrl}
                portfolioUrl={selectedBooking.studentPortfolioUrl}
                resumeLabel={
                  selectedBooking.authorizedDocuments[0]?.title
                    ? `Open ${selectedBooking.authorizedDocuments[0].title}`
                    : "View Candidate Resume (PDF)"
                }
              />
            </div>

            {/* Timeline */}
            <div className="space-y-2 text-xs pt-2 border-t border-[#E7E7EB]">
              <span className="font-bold text-[#18181B]">Booking Audit Trail:</span>
              <div className="space-y-1">
                {selectedBooking.timeline.map((ev, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-[#73737C] text-[11px]">
                    <span className="font-mono text-[#73737C] shrink-0">{ev.timestamp}:</span>
                    <span>{ev.event}</span>
                  </div>
                ))}
              </div>
            </div>
          </MotionCard>
        ) : (
          <div className="lg:col-span-7 rounded-2xl border border-[#E7E7EB] bg-white p-10 shadow-2xs text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#5145CD] mx-auto">
              <CalendarCheck className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#18181B]">
              {bookings.length === 0 ? "Ready for Dispatch & Direct Bookings" : "Select a Booking to View Details"}
            </h3>
            <p className="text-xs text-[#73737C] max-w-md mx-auto leading-relaxed">
              {bookings.length === 0
                ? "Your mentor profile is calibrated and active. When candidates complete checkout or a matching Smart Match request arrives, it will appear here."
                : "Choose any session from the left queue to inspect meeting room details, rubric context, and deliverables."}
            </p>
          </div>
        )}
      </div>

      {/* Cancel Booking Modal (PRD §12.2 Compliance) */}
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
            {cancelError && <p className="mt-1 text-xs font-medium text-[#BA1A1A]">{cancelError}</p>}
          </div>
        </div>
      </MentorModal>
    </div>
  );
}
