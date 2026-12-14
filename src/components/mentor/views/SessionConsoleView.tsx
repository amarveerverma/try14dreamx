"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MotionCard, MotionTabs } from "@/components/ui/motion";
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
  ArrowLeft,
  Maximize2,
  Search,
  Calendar,
  EyeOff,
  X,
  ArrowRight,
  Layers,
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
  onExitWorkspace?: () => void;
  onRecordMentorJoin: (bookingId: string) => Promise<void> | void;
  onMarkSessionCompleted: (bookingId: string) => Promise<void> | void;
  onSaveOrSubmitReport: (
    bookingId: string,
    payload: ReportSavePayload,
    submitFinal: boolean
  ) => Promise<void> | void;
  onNavigateToReport?: (reportId?: string) => void;
}

type ConsoleListFilter = "all" | "active" | "completed" | "cancelled";

export function SessionConsoleView({
  bookings,
  reports,
  selectedBookingId,
  mentorName,
  onSelectBooking,
  onExitWorkspace,
  onRecordMentorJoin,
  onMarkSessionCompleted,
  onSaveOrSubmitReport,
  onNavigateToReport,
}: SessionConsoleViewProps) {
  const [listFilter, setListFilter] = React.useState<ConsoleListFilter>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [localClosed, setLocalClosed] = React.useState(false);

  // Resolve active full-screen workspace strictly from explicit selection (no auto-fallback to bookings[0])
  const currentBooking = React.useMemo(() => {
    if (localClosed || !selectedBookingId) return null;
    return bookings.find((b) => b.id === selectedBookingId) || null;
  }, [bookings, selectedBookingId, localClosed]);

  React.useEffect(() => {
    if (selectedBookingId) {
      setLocalClosed(false);
    }
  }, [selectedBookingId]);

  const handleOpenBooking = (bookingId: string) => {
    setLocalClosed(false);
    onSelectBooking(bookingId);
  };

  const handleCloseConsole = React.useCallback(() => {
    if (onExitWorkspace) {
      onExitWorkspace();
    } else {
      setLocalClosed(true);
    }
  }, [onExitWorkspace]);

  // Esc key closes full-screen console back to Workspace List
  React.useEffect(() => {
    if (!currentBooking) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleCloseConsole();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentBooking, handleCloseConsole]);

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

  const insertNoteSection = (heading: string) => {
    setDraftSummary((prev) => {
      const prefix = prev.trim() ? `${prev.trim()}\n\n` : "";
      return `${prefix}### ${heading}\n- `;
    });
  };

  const activeBookingsCount = bookings.filter(
    (b) => b.status !== "Completed" && b.status !== "Cancelled"
  ).length;
  const completedBookingsCount = bookings.filter(
    (b) => b.status === "Completed"
  ).length;
  const cancelledBookingsCount = bookings.filter(
    (b) => b.status === "Cancelled"
  ).length;

  const filteredWorkspaces = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (
        listFilter === "active" &&
        (b.status === "Completed" || b.status === "Cancelled")
      ) {
        return false;
      }
      if (listFilter === "completed" && b.status !== "Completed") return false;
      if (listFilter === "cancelled" && b.status !== "Cancelled") return false;

      if (!q) return true;
      const svcTitle = getServiceById(b.serviceId).name.toLowerCase();
      return (
        b.bookingRef.toLowerCase().includes(q) ||
        b.studentName.toLowerCase().includes(q) ||
        (b.targetRole || "").toLowerCase().includes(q) ||
        (b.targetDomain || "").toLowerCase().includes(q) ||
        b.serviceId.toLowerCase().includes(q) ||
        svcTitle.includes(q)
      );
    });
  }, [bookings, listFilter, searchQuery]);

  if (bookings.length === 0) {
    return (
      <MotionCard className="p-10 text-center space-y-2">
        <Video className="h-8 w-8 text-[#73737C] mx-auto" />
        <h3 className="text-sm font-bold text-[#18181B]">
          No Session Workspaces Assigned Yet
        </h3>
        <p className="text-xs text-[#73737C] max-w-md mx-auto">
          Confirmed Direct or Smart Match bookings will appear here as interactive session workspaces with candidate dossiers, secure artifacts, live chat, and structured observation notes.
        </p>
      </MotionCard>
    );
  }

  const activeSvc = currentBooking ? getServiceById(currentBooking.serviceId) : null;

  return (
    <div className="space-y-6">
      {/* ================================================================ */}
      {/* STAGE 1: WORKSPACE LIST VIEW (Default when entering Live Console) */}
      {/* ================================================================ */}
      <MotionCard className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#3828B5]">
                <Layers className="h-3 w-3" />
                Live Console Workspaces ({bookings.length})
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#16834A]">
                Full-Screen Focus Mode
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
              Select a Session Workspace
            </h1>
            <p className="text-xs sm:text-sm text-[#73737C] max-w-2xl">
              Choose any booking workspace below to launch its dedicated full-screen console with Meet controls, candidate dossier, session notes, and human chat.
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="h-4 w-4 text-[#73737C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ref, candidate, or service..."
              className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] pl-9 pr-3 py-2 text-xs text-[#18181B] focus:border-[#5145CD] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <MotionTabs
          layoutId="mentor-console-workspace-filters"
          size="sm"
          value={listFilter}
          onChange={(v) => setListFilter(v as ConsoleListFilter)}
          items={[
            { id: "all", label: `All Workspaces (${bookings.length})` },
            { id: "active", label: `Live & Upcoming (${activeBookingsCount})` },
            { id: "completed", label: `Completed (${completedBookingsCount})` },
            { id: "cancelled", label: `Cancelled (${cancelledBookingsCount})` },
          ]}
        />
      </MotionCard>

      {/* Workspace List Grid / Rows */}
      {filteredWorkspaces.length === 0 ? (
        <MotionCard className="p-8 text-center space-y-2 text-xs text-[#73737C]">
          <p className="font-semibold text-[#18181B]">No workspaces match your current filter.</p>
          <button
            type="button"
            onClick={() => {
              setListFilter("all");
              setSearchQuery("");
            }}
            className="rounded-lg border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-1.5 font-semibold text-[#18181B] hover:bg-white cursor-pointer"
          >
            Reset Filters
          </button>
        </MotionCard>
      ) : (
        <div className="space-y-3">
          {filteredWorkspaces.map((b) => {
            const svc = getServiceById(b.serviceId);
            const isSelected = currentBooking?.id === b.id;
            const briefStatusLabel = b.prepBrief?.status || "Submitted";

            return (
              <MotionCard
                key={b.id}
                className={`p-4 sm:p-5 transition-all cursor-pointer ${
                  isSelected
                    ? "border-[#5145CD] ring-2 ring-[#5145CD]/15"
                    : "hover:border-[#C7D2FE]"
                }`}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenBooking(b.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleOpenBooking(b.id);
                    }
                  }}
                  className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-left"
                >
                  {/* Left: Identity & Context */}
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 font-mono text-xs font-bold text-[#3828B5]">
                        {b.bookingRef}
                      </span>
                      <StatusBadge
                        label={b.status}
                        tone={getToneForStatus(b.status)}
                      />
                      <span className="rounded-full border border-[#E7E7EB] bg-[#F7F7F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#73737C]">
                        {b.bookingMode}
                      </span>
                      {b.studentName.startsWith("Candidate #") && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#4F46E5]">
                          <EyeOff className="h-3 w-3" />
                          Anonymous
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <h2 className="text-base font-bold text-[#18181B]">
                        {b.studentName}
                      </h2>
                      <span className="text-xs text-[#73737C]">•</span>
                      <span className="text-xs sm:text-sm font-semibold text-[#5145CD]">
                        {svc.id || b.serviceId} · {svc.name} ({b.durationMinutes}m)
                      </span>
                    </div>

                    <p className="text-xs text-[#73737C] line-clamp-1">
                      Target: <strong className="text-[#18181B]">{b.targetRole || b.targetDomain}</strong>
                      {b.sessionGoal ? ` — “${b.sessionGoal}”` : ""}
                    </p>
                  </div>

                  {/* Middle: Schedule, Brief & Report Status */}
                  <div className="flex flex-wrap items-center gap-4 text-xs shrink-0">
                    <div className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 space-y-0.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#73737C] flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        IST Schedule
                      </div>
                      <div className="font-mono font-semibold text-[#18181B]">
                        {b.scheduledDate} · {b.scheduledTime}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 space-y-0.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
                        Brief &amp; Deliverable
                      </div>
                      <div className="font-semibold text-[#18181B]">
                        Brief: <span className="text-[#16834A]">{briefStatusLabel}</span> · {b.reportStatus}
                      </div>
                    </div>
                  </div>

                  {/* Right: Launch Action */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenBooking(b.id);
                      }}
                      className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3828B5] cursor-pointer shadow-xs"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>Open Full-Screen Console</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </MotionCard>
            );
          })}
        </div>
      )}

      {/* ================================================================= */}
      {/* STAGE 2: FULL-SCREEN SESSION CONSOLE OVERLAY (When Booking Open) */}
      {/* ================================================================= */}
      <AnimatePresence>
        {currentBooking && activeSvc && (
          <motion.div
            key={currentBooking.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[45] bg-[#F7F7F8] flex flex-col overflow-hidden"
          >
            {/* Full-Screen Sticky Header Command Bar */}
            <header className="shrink-0 bg-white border-b border-[#E7E7EB] px-4 sm:px-6 py-3">
              <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCloseConsole}
                    className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs font-semibold text-[#18181B] hover:bg-white hover:border-[#C7D2FE] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>All Workspaces ({bookings.length})</span>
                  </button>

                  {bookings.length > 1 && (
                    <select
                      aria-label="Switch active booking workspace"
                      value={currentBooking.id}
                      onChange={(e) => handleOpenBooking(e.target.value)}
                      className="rounded-xl border border-[#E7E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#18181B] focus:border-[#5145CD] focus:outline-none max-w-[240px]"
                    >
                      {bookings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.bookingRef} · {b.studentName}
                        </option>
                      ))}
                    </select>
                  )}

                  <StatusBadge
                    label={currentBooking.status}
                    tone={getToneForStatus(currentBooking.status)}
                  />

                  <span className="hidden sm:inline text-xs font-semibold text-[#18181B]">
                    {activeSvc.name} ({currentBooking.durationMinutes}m)
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {currentBooking.meetingUrl && (
                    <button
                      type="button"
                      onClick={handleCopyMeetingUrl}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs font-mono text-[#18181B] hover:border-[#C7D2FE] cursor-pointer"
                      title="Copy meeting URL"
                    >
                      <span className="truncate max-w-[170px]">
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
                            ? "Re-open Meet ↗"
                            : "Join Session (Meet) ↗"}
                        </span>
                      </button>
                    )}

                  {currentBooking.status !== "Completed" &&
                    currentBooking.status !== "Cancelled" && (
                      <button
                        type="button"
                        disabled={completeBusy}
                        onClick={handleCompleteSession}
                        className="tactile inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-[#16834A] hover:bg-emerald-100 disabled:opacity-60 cursor-pointer"
                      >
                        {completeBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>Mark Completed</span>
                      </button>
                    )}

                  {onNavigateToReport && (
                    <button
                      type="button"
                      onClick={() => onNavigateToReport(currentReport?.id)}
                      className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-2 text-xs font-semibold text-[#3828B5] hover:bg-[#E0E7FF] cursor-pointer"
                    >
                      <span>Report Builder (48h) →</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleCloseConsole}
                    aria-label="Exit full-screen console"
                    title="Exit Full Screen (Esc)"
                    className="inline-flex items-center justify-center rounded-xl border border-[#E7E7EB] bg-white p-2 text-[#73737C] hover:text-[#18181B] hover:bg-[#F7F7F8] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </header>

            {/* Full-Screen Scrollable Workspace Body */}
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
                {/* 1. Active Session Context & Attendance Strip */}
                <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#3828B5]">
                          {currentBooking.bookingMode} • {currentBooking.studentName}
                        </span>
                        {currentBooking.studentName.startsWith("Candidate #") && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#4F46E5]">
                            <EyeOff className="h-3 w-3" />
                            Anonymous Mode (Identity Masked)
                          </span>
                        )}
                        <span className="text-[11px] text-[#73737C]">
                          Mentor: <strong className="text-[#18181B]">{mentorName}</strong>
                        </span>
                      </div>

                      <h1 className="text-lg sm:text-xl font-bold text-[#18181B]">
                        {currentBooking.bookingRef} • {activeSvc.name} ({currentBooking.durationMinutes}m)
                      </h1>
                    </div>

                    <div className="text-xs text-[#73737C] flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[#18181B]">
                        {currentBooking.scheduledDate} · {currentBooking.scheduledTime} IST
                      </span>
                      <span>•</span>
                      <span className="font-semibold text-[#16834A]">
                        Pre-Session Brief: {currentBooking.prepBrief?.status || "Submitted"}
                      </span>
                    </div>
                  </div>

                  {/* Compact 3-Col Attendance & SLA Strip */}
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

                {/* 2. 12-Col Full-Screen Split: Left (Dossier + Notes, 7) | Right (Booking Chat, 5) */}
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
                              Target Role:{" "}
                              <strong className="text-[#18181B]">
                                {currentBooking.targetRole || currentBooking.targetDomain}
                              </strong>
                            </p>
                          </div>
                        </div>
                      </div>

                      <CandidateArtifactsBar
                        bookingId={currentBooking.id}
                        hasResume={
                          currentBooking.hasResume ||
                          currentBooking.authorizedDocuments.length > 0
                        }
                        linkedinUrl={currentBooking.studentLinkedinUrl}
                        githubUrl={currentBooking.studentGithubUrl}
                        portfolioUrl={currentBooking.studentPortfolioUrl}
                        resumeLabel={
                          currentBooking.studentName.startsWith("Candidate #")
                            ? "PII-Redacted Resume Brief"
                            : "View Student Resume PDF"
                        }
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
                          {Object.entries(
                            currentBooking.prepBrief.serviceSpecificAnswers || {}
                          ).map(([k, v]) => (
                            <div
                              key={k}
                              className="rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/45 px-3.5 py-2 text-xs text-[#18181B]"
                            >
                              <strong className="capitalize">
                                {k.replace(/([A-Z])/g, " $1")}:
                              </strong>{" "}
                              {v}
                            </div>
                          ))}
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
                          Synced into 48h Deliverable Draft
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-[#73737C] mr-1">
                          Quick Sections:
                        </span>
                        {[
                          "Technical / Core Depth",
                          "Key Trade-Offs & Gaps",
                          "Actionable Next Drills",
                        ].map((heading) => (
                          <button
                            key={heading}
                            type="button"
                            onClick={() => insertNoteSection(heading)}
                            className="rounded-lg border border-[#E7E7EB] bg-[#F7F7F8] px-2.5 py-1 text-[11px] font-semibold text-[#18181B] hover:border-[#C7D2FE] hover:bg-[#EEF2FF] cursor-pointer"
                          >
                            + {heading}
                          </button>
                        ))}
                      </div>

                      <textarea
                        rows={8}
                        value={draftSummary}
                        onChange={(e) => setDraftSummary(e.target.value)}
                        placeholder={`Capture key observations, trade-off reasoning, and actionable next drills for ${currentBooking.studentName} (${activeSvc.name})...`}
                        className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3.5 text-xs text-[#18181B] focus:border-[#5145CD] focus:bg-white focus:outline-none leading-relaxed font-sans"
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

                  {/* Right 5 Cols: Human-to-Human Booking Messages */}
                  <div className="lg:col-span-5 lg:sticky lg:top-0 rounded-2xl bg-white border border-[#E7E7EB] p-4 sm:p-5">
                    <BookingChatDrawer bookingId={currentBooking.id} viewerRole="mentor" />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
