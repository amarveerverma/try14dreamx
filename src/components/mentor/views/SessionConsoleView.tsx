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
  Copy,
  Check,
  FileText,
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
  const [copiedUrl, setCopiedUrl] = React.useState(false);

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

  const handleCopyMeetingUrl = () => {
    if (!currentBooking?.meetingUrl) return;
    void navigator.clipboard.writeText(currentBooking.meetingUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  if (bookings.length === 0) {
    return (
      <div className="rounded-2xl bg-white border border-[#E7E7EB] p-10 text-center space-y-2">
        <Video className="h-8 w-8 text-[#73737C] mx-auto" />
        <h3 className="text-sm font-bold text-[#18181B]">
          No Sessions Assigned Yet
        </h3>
        <p className="text-xs text-[#73737C] max-w-md mx-auto">
          Confirmed Direct or Smart Match bookings will appear here with candidate readiness briefs, secure resume access, live chat, attendance tracking, and observation scratchpads.
        </p>
      </div>
    );
  }

  const svc = currentBooking ? getServiceById(currentBooking.serviceId) : null;

  return (
    <div className="space-y-5">
      {/* Compact Session Switcher Bar when multiple sessions exist */}
      {bookings.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#73737C] shrink-0 mr-1">
            Workspace ({bookings.length}):
          </span>
          {bookings.map((b) => {
            const active = b.id === currentBooking?.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBooking(b.id)}
                className={`tactile shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? "bg-[#EEF2FF] border-[#5145CD] text-[#3828B5]"
                    : "bg-white border-[#E7E7EB] text-[#73737C] hover:text-[#18181B]"
                }`}
              >
                <span className="font-mono font-bold">{b.bookingRef}</span>
                <span>·</span>
                <span className="truncate max-w-[140px]">{b.studentName}</span>
              </button>
            );
          })}
        </div>
      )}

      {currentBooking && svc && (
        <>
          {/* 1. Full-Width Active Session Header Card (Stitch 07_live_console) */}
          <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={currentBooking.status}
                    tone={getToneForStatus(currentBooking.status)}
                  />
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#3828B5]">
                    {currentBooking.bookingMode} • {currentBooking.studentName}
                  </span>
                  <span className="text-[11px] text-[#73737C]">
                    Mentor: <strong className="text-[#18181B]">{mentorName}</strong>
                  </span>
                </div>

                <h1 className="text-lg sm:text-xl font-bold text-[#18181B]">
                  {currentBooking.bookingRef} • {svc.name} ({currentBooking.durationMinutes}m)
                </h1>

                <p className="text-xs text-[#73737C] flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-[#18181B]">
                    {currentBooking.scheduledDate} · {currentBooking.scheduledTime} IST
                  </span>
                  <span>•</span>
                  <span className="font-semibold text-[#16834A]">
                    Pre-Session Brief: {currentBooking.prepBrief?.status || "Submitted"}
                  </span>
                </p>
              </div>

              <div className="flex flex-col sm:items-end gap-2 shrink-0">
                <div className="flex flex-wrap items-center gap-2">
                  {currentBooking.meetingUrl && (
                    <button
                      type="button"
                      onClick={handleCopyMeetingUrl}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs font-mono text-[#18181B] hover:border-[#C7D2FE] cursor-pointer"
                      title="Copy meeting URL"
                    >
                      <span className="truncate max-w-[180px]">
                        {currentBooking.meetingUrl.replace(/^https?:\/\//, "")}
                      </span>
                      {copiedUrl ? (
                        <Check className="h-3.5 w-3.5 text-[#16834A]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#73737C]" />
                      )}
                    </button>
                  )}

                  {currentBooking.status !== "Cancelled" &&
                    currentBooking.status !== "Completed" && (
                      <button
                        type="button"
                        disabled={joinBusy}
                        onClick={handleJoinSession}
                        className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3828B5] disabled:opacity-60 cursor-pointer"
                      >
                        {joinBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Video className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {currentBooking.attendance.mentorJoinedAt
                            ? "Re-open Meeting Link ↗"
                            : "Join Session (Meet) ↗"}
                        </span>
                      </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {currentBooking.status !== "Completed" &&
                    currentBooking.status !== "Cancelled" && (
                      <button
                        type="button"
                        disabled={completeBusy}
                        onClick={handleCompleteSession}
                        className="tactile inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#16834A] hover:bg-emerald-100 disabled:opacity-60 cursor-pointer"
                      >
                        {completeBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>Mark Completed ✓</span>
                      </button>
                    )}

                  {onNavigateToReport && (
                    <button
                      type="button"
                      onClick={() => onNavigateToReport(currentReport?.id)}
                      className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-1.5 text-xs font-semibold text-[#3828B5] hover:bg-[#E0E7FF] cursor-pointer"
                    >
                      <span>Open Report Builder (48h) →</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Compact 3-Col Attendance Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] p-3 text-xs">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[#5145CD]" />
                <div>
                  <div className="text-[11px] text-[#73737C]">Mentor Check-In</div>
                  <div className="font-semibold text-[#18181B]">
                    {currentBooking.attendance.mentorJoinedAt || "Not Joined Yet"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[#16834A]" />
                <div>
                  <div className="text-[11px] text-[#73737C]">Student Check-In</div>
                  <div className="font-semibold text-[#18181B]">
                    {currentBooking.attendance.studentJoinedAt || "Pending"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#A7670B]" />
                <div>
                  <div className="text-[11px] text-[#73737C]">Report SLA</div>
                  <div className="font-semibold text-[#18181B]">
                    {currentBooking.reportStatus}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. 12-Col Body Split: Left (Dossier + Scratchpad, 7) | Right (Booking Chat, 5) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 7 Cols */}
            <div className="lg:col-span-7 space-y-5">
              {/* Candidate Dossier Card */}
              <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#5145CD]">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#18181B]">
                        Candidate Dossier
                      </h3>
                      <p className="text-[11px] text-[#73737C]">
                        Target Role: <strong className="text-[#18181B]">{currentBooking.targetRole || currentBooking.targetDomain}</strong>
                      </p>
                    </div>
                  </div>
                </div>

                <CandidateArtifactsBar
                  bookingId={currentBooking.id}
                  hasResume={
                    currentBooking.hasResume || currentBooking.authorizedDocuments.length > 0
                  }
                  linkedinUrl={currentBooking.studentLinkedinUrl}
                  githubUrl={currentBooking.studentGithubUrl}
                  portfolioUrl={currentBooking.studentPortfolioUrl}
                  resumeLabel="View Student Resume PDF"
                />

                <div className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3.5 space-y-1 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
                    Primary Goal
                  </div>
                  <p className="text-[#18181B] leading-relaxed">
                    {currentBooking.sessionGoal ||
                      "No pre-session objective provided by candidate."}
                  </p>
                </div>

                {currentBooking.prepBrief && (
                  <div className="space-y-2 text-xs">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
                      Pinned Candidate Questions ({currentBooking.prepBrief.status})
                    </div>
                    {currentBooking.prepBrief.topQuestions.length > 0 && (
                      <div className="space-y-1.5">
                        {currentBooking.prepBrief.topQuestions.map((q, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-[#E7E7EB] bg-white px-3.5 py-2.5 flex items-start gap-2"
                          >
                            <span className="font-mono text-[11px] font-bold text-[#5145CD] shrink-0">
                              Q{idx + 1}
                            </span>
                            <span className="text-[#18181B]">{q}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {Object.entries(currentBooking.prepBrief.serviceSpecificAnswers || {}).map(
                      ([k, v]) => (
                        <div
                          key={k}
                          className="rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/45 px-3.5 py-2 text-xs text-[#18181B]"
                        >
                          <strong className="capitalize">
                            {k.replace(/([A-Z])/g, " $1")}:
                          </strong>{" "}
                          {v}
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>

              {/* Structured Session Notes Card */}
              <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#5145CD]" />
                    <h3 className="text-sm font-bold text-[#18181B]">
                      Structured Session Notes
                    </h3>
                  </div>
                  <span className="text-[11px] text-[#73737C]">
                    Stored directly into 48h Deliverable Draft
                  </span>
                </div>

                <textarea
                  rows={6}
                  value={draftSummary}
                  onChange={(e) => setDraftSummary(e.target.value)}
                  placeholder={`Capture key observations, trade-off reasoning, and actionable next drills for ${currentBooking.studentName} (${svc.name})...`}
                  className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3 text-xs text-[#18181B] focus:border-[#5145CD] focus:bg-white focus:outline-none leading-relaxed"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={saveBusy}
                    onClick={handleSaveDraft}
                    className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#E7E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#F7F7F8] disabled:opacity-60 cursor-pointer"
                  >
                    {saveBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>Save Draft Notes</span>
                  </button>

                  {onNavigateToReport && (
                    <button
                      type="button"
                      onClick={() => onNavigateToReport(currentReport?.id)}
                      className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3828B5] cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Proceed to Verdict Report →</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Booking Chat (#8A) */}
            <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E7E7EB] p-4 sm:p-5">
              <BookingChatDrawer bookingId={currentBooking.id} viewerRole="mentor" />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
