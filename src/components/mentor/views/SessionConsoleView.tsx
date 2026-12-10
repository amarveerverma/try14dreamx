"use client";

import * as React from "react";
import { StatusBadge } from "../StatusBadge";
import { CandidateArtifactsBar } from "../CandidateArtifactsBar";
import { BookingChatDrawer } from "@/components/chat/BookingChatDrawer";
import {
  ActionPlanItem,
  MentorBooking,
  SessionReport,
  getServiceById,
  getToneForStatus,
} from "../types";
import {
  Video,
  CheckCircle2,
  Save,
  Send,
  Clock,
  Loader2,
  UserCheck,
  Sparkles,
} from "lucide-react";

export interface ReportSavePayload {
  summary: string;
  strengths?: string[];
  growthAreas?: string[];
  actionItems?: ActionPlanItem[];
  rubricScores?: Record<string, number>;
  templateKey?: string;
  structuredSections?: Record<string, string>;
  verdict?: "strong_hire" | "lean_hire" | "not_ready" | null;
  verdictRationale?: string | null;
  strengthsJson?: string[];
  weaknessesJson?: Array<{
    weakness: string;
    evidence_example: string;
    practical_step: string;
  }>;
  aiCheckUsed?: boolean;
  aiQualityAudit?: unknown;
  aiOverridesJson?: unknown[];
}

interface SessionConsoleViewProps {
  bookings: MentorBooking[];
  reports: SessionReport[];
  selectedBookingId?: string;
  mentorName: string;
  onSelectBooking: (bookingId: string) => void;
  onRecordMentorJoin: (bookingId: string) => Promise<void> | void;
  onMarkSessionCompleted: (bookingId: string) => Promise<void> | void;
  onSaveOrSubmitReport: (
    bookingId: string,
    payload: ReportSavePayload,
    submitFinal: boolean
  ) => Promise<void> | void;
  onNavigateToReport?: (reportId?: string) => void;
}

export function SessionConsoleView({
  bookings,
  reports,
  selectedBookingId,
  mentorName,
  onSelectBooking,
  onRecordMentorJoin,
  onMarkSessionCompleted,
  onSaveOrSubmitReport,
  onNavigateToReport,
}: SessionConsoleViewProps) {
  const currentBooking = React.useMemo(() => {
    if (selectedBookingId) {
      return bookings.find((b) => b.id === selectedBookingId) || bookings[0] || null;
    }
    return bookings[0] || null;
  }, [bookings, selectedBookingId]);

  const currentReport = React.useMemo(() => {
    if (!currentBooking) return null;
    return reports.find((r) => r.bookingId === currentBooking.id) || null;
  }, [currentBooking, reports]);

  const [draftSummary, setDraftSummary] = React.useState(
    currentReport?.summary || ""
  );
  const [joinBusy, setJoinBusy] = React.useState(false);
  const [completeBusy, setCompleteBusy] = React.useState(false);
  const [saveBusy, setSaveBusy] = React.useState(false);

  // Sync draft state whenever active booking/report changes
  React.useEffect(() => {
    setDraftSummary(currentReport?.summary || "");
  }, [currentBooking?.id, currentReport?.summary]);

  const handleJoinSession = async () => {
    if (!currentBooking) return;
    setJoinBusy(true);
    try {
      await onRecordMentorJoin(currentBooking.id);
      if (currentBooking.meetingUrl) {
        window.open(currentBooking.meetingUrl, "_blank", "noopener,noreferrer");
      }
    } finally {
      setJoinBusy(false);
    }
  };

  const handleCompleteSession = async () => {
    if (!currentBooking) return;
    setCompleteBusy(true);
    try {
      await onMarkSessionCompleted(currentBooking.id);
    } finally {
      setCompleteBusy(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!currentBooking) return;
    setSaveBusy(true);
    try {
      await onSaveOrSubmitReport(
        currentBooking.id,
        {
          summary: draftSummary,
          templateKey: currentBooking.serviceId,
        },
        false
      );
    } finally {
      setSaveBusy(false);
    }
  };

  if (bookings.length === 0) {
    return (
      <div className="rounded-xl bg-white border border-[#e7e7eb] p-10 text-center space-y-2">
        <Video className="h-8 w-8 text-zinc-400 mx-auto" />
        <h3 className="text-sm font-bold text-[#171717]">
          No Sessions Assigned Yet
        </h3>
        <p className="text-xs text-[#66666f] max-w-md mx-auto">
          Confirmed Direct or Smart Match bookings will appear here with candidate readiness briefs, secure resume access, attendance tracking, and deliverable drafting.
        </p>
      </div>
    );
  }

  const svc = currentBooking ? getServiceById(currentBooking.serviceId) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Session Selector */}
      <div className="lg:col-span-4 rounded-xl bg-white border border-[#e7e7eb] p-4 space-y-3 h-fit">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#66666f]">
            Session Workspace ({bookings.length})
          </h3>
          <span className="text-[11px] font-medium text-[#171717]">
            {mentorName}
          </span>
        </div>

        <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
          {bookings.map((b) => {
            const active = b.id === currentBooking?.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBooking(b.id)}
                className={`w-full text-left rounded-lg border p-3 transition-colors ${
                  active
                    ? "border-[#5145cd] bg-indigo-50/50"
                    : "border-[#e7e7eb] bg-[#fafafc] hover:border-zinc-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#5145cd]">
                    {b.bookingRef}
                  </span>
                  <StatusBadge label={b.status} tone={getToneForStatus(b.status)} />
                </div>
                <div className="mt-1 text-xs font-bold text-[#171717] truncate">
                  {b.studentName}
                </div>
                <div className="mt-0.5 text-[11px] text-[#66666f] truncate">
                  {b.serviceId} • {b.scheduledDate} {b.scheduledTime}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Active Console */}
      {currentBooking && svc && (
        <div className="lg:col-span-8 space-y-5">
          {/* Header & Live Actions */}
          <div className="rounded-xl bg-white border border-[#e7e7eb] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[#fafafc] border border-[#e7e7eb] px-2 py-0.5 font-mono text-xs font-bold text-[#171717]">
                    {currentBooking.bookingRef}
                  </span>
                  <StatusBadge
                    label={currentBooking.status}
                    tone={getToneForStatus(currentBooking.status)}
                  />
                  <StatusBadge
                    label={currentBooking.bookingMode}
                    tone="primary"
                  />
                </div>
                <h2 className="mt-2 text-lg font-bold text-[#171717]">
                  {svc.name} with {currentBooking.studentName}
                </h2>
                <p className="text-xs text-[#66666f]">
                  {currentBooking.scheduledDate} • {currentBooking.scheduledTime} IST (
                  {currentBooking.durationMinutes} min) • Target:{" "}
                  {currentBooking.targetRole || currentBooking.targetDomain}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {currentBooking.status !== "Cancelled" &&
                  currentBooking.status !== "Completed" && (
                    <button
                      type="button"
                      disabled={joinBusy}
                      onClick={handleJoinSession}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#5145cd] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4035b3] disabled:opacity-60"
                    >
                      {joinBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Video className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {currentBooking.attendance.mentorJoinedAt
                          ? "Re-open Meeting Link"
                          : "Check In & Join Session"}
                      </span>
                    </button>
                  )}

                {currentBooking.status !== "Completed" &&
                  currentBooking.status !== "Cancelled" && (
                    <button
                      type="button"
                      disabled={completeBusy}
                      onClick={handleCompleteSession}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                    >
                      {completeBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      <span>Mark Completed</span>
                    </button>
                  )}
              </div>
            </div>

            {/* Attendance Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg bg-[#fafafc] border border-[#e7e7eb] p-3 text-xs">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[#5145cd]" />
                <div>
                  <div className="text-[11px] text-[#66666f]">Mentor Check-In</div>
                  <div className="font-semibold text-[#171717]">
                    {currentBooking.attendance.mentorJoinedAt || "Not Joined Yet"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-emerald-600" />
                <div>
                  <div className="text-[11px] text-[#66666f]">Student Check-In</div>
                  <div className="font-semibold text-[#171717]">
                    {currentBooking.attendance.studentJoinedAt || "Pending"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-600" />
                <div>
                  <div className="text-[11px] text-[#66666f]">Report SLA</div>
                  <div className="font-semibold text-[#171717]">
                    {currentBooking.reportStatus}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Pre-Session Context & Authorized Student Documents */}
          <div className="rounded-xl bg-white border border-[#e7e7eb] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#171717] flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#5145cd]" />
                <span>Candidate Brief & Authorized Files</span>
              </h3>
            </div>

            <CandidateArtifactsBar
              bookingId={currentBooking.id}
              hasResume={
                currentBooking.hasResume || currentBooking.authorizedDocuments.length > 0
              }
              linkedinUrl={currentBooking.studentLinkedinUrl}
              githubUrl={currentBooking.studentGithubUrl}
              portfolioUrl={currentBooking.studentPortfolioUrl}
              resumeLabel="View Student Resume (PDF)"
            />

            {currentBooking.prepBrief ? (
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/45 p-3.5 space-y-2 text-xs text-[#171717]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#5145cd]">
                    Zero-Waste Pre-Session Brief ({currentBooking.prepBrief.status})
                  </span>
                  <span className="font-semibold text-[#171717]">
                    Target: {currentBooking.prepBrief.targetRole}
                  </span>
                </div>
                {currentBooking.prepBrief.topQuestions.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 text-zinc-700">
                    {currentBooking.prepBrief.topQuestions.map((q, idx) => (
                      <li key={idx}>
                        <strong>Q{idx + 1}:</strong> {q}
                      </li>
                    ))}
                  </ul>
                )}
                {Object.entries(currentBooking.prepBrief.serviceSpecificAnswers || {}).map(
                  ([k, v]) => (
                    <p key={k} className="text-zinc-700">
                      <strong className="capitalize">{k.replace(/([A-Z])/g, " $1")}:</strong> {v}
                    </p>
                  )
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3.5 text-xs text-[#171717]">
                <div className="font-semibold text-[#66666f] mb-1">
                  Student Pre-Session Goal &amp; Notes
                </div>
                <p className="leading-relaxed">
                  {currentBooking.sessionGoal ||
                    "No pre-session notes provided by candidate."}
                </p>
              </div>
            )}
            {/* Booking Chat Drawer (#8A) */}
            <BookingChatDrawer bookingId={currentBooking.id} viewerRole="mentor" />
          </div>

          {/* Live Scratchpad / Quick Report Draft */}
          <div className="rounded-xl bg-white border border-[#e7e7eb] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#171717]">
                  Session Observation Notes & Draft
                </h3>
                <p className="text-xs text-[#66666f]">
                  Autosave or store live working notes here before finalizing the structured 48h deliverable report.
                </p>
              </div>
              {onNavigateToReport && (
                <button
                  type="button"
                  onClick={() => onNavigateToReport(currentReport?.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-[#5145cd] hover:bg-indigo-100"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Open Structured Report Editor</span>
                </button>
              )}
            </div>

            <textarea
              rows={5}
              value={draftSummary}
              onChange={(e) => setDraftSummary(e.target.value)}
              placeholder={`Capture key observations for ${currentBooking.studentName} (${svc.name})...`}
              className="w-full rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3 text-xs text-[#171717] focus:border-[#5145cd] focus:bg-white focus:outline-none"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={saveBusy}
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                {saveBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>Save Draft Notes to Server</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
