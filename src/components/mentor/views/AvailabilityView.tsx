"use client";

import * as React from "react";
import { StatusBadge } from "../StatusBadge";
import { WeeklySlot, DateException, MentorBooking } from "../types";
import { MotionCard, MotionTabs } from "@/components/ui/motion";
import { getIstDateOffsetIso } from "@/lib/mentors/smart-match-windows";
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  Save,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  List,
  LayoutGrid,
  Loader2,
  Zap,
} from "lucide-react";

interface AvailabilityViewProps {
  weeklySlots: WeeklySlot[];
  exceptions: DateException[];
  bookings: MentorBooking[];
  isAcceptingDirectBookings?: boolean;
  isAcceptingSmartMatch?: boolean;
  onSaveAvailability: (
    slots: WeeklySlot[],
    prefs?: {
      isAcceptingDirectBookings?: boolean;
      isAcceptingSmartMatch?: boolean;
    }
  ) => Promise<void> | void;
  onAddException?: (payload: {
    exceptionDate: string;
    exceptionType: "blocked" | "override";
    startTime?: string;
    endTime?: string;
    reason?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteException?: (exceptionId: string) => Promise<void>;
}

const ORDERED_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const DAY_NAME_FROM_JS_DAY = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

function parseHours(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
  return Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
}

function formatDateIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function AvailabilityView({
  weeklySlots,
  exceptions,
  bookings,
  isAcceptingDirectBookings = true,
  isAcceptingSmartMatch = true,
  onSaveAvailability,
  onAddException,
  onDeleteException,
}: AvailabilityViewProps) {
  const [viewMode, setViewMode] = React.useState<"weekly" | "calendar" | "agenda">(
    "weekly"
  );
  const [slots, setSlots] = React.useState<WeeklySlot[]>(weeklySlots);
  const [acceptDirect, setAcceptDirect] = React.useState(isAcceptingDirectBookings);
  const [acceptSmart, setAcceptSmart] = React.useState(isAcceptingSmartMatch);
  const [isSavingSlots, setIsSavingSlots] = React.useState(false);

  // New weekly slot inputs
  const [newDay, setNewDay] = React.useState<string>("Monday");
  const [newStart, setNewStart] = React.useState("19:00");
  const [newEnd, setNewEnd] = React.useState("21:00");

  // Date exception inputs
  const [exceptionDate, setExceptionDate] = React.useState("");
  const [exceptionType, setExceptionType] = React.useState<"blocked" | "override">(
    "blocked"
  );
  const [overrideStart, setOverrideStart] = React.useState("18:00");
  const [overrideEnd, setOverrideEnd] = React.useState("20:00");
  const [exceptionReason, setExceptionReason] = React.useState("");
  const [exceptionError, setExceptionError] = React.useState<string | null>(null);
  const [isSavingException, setIsSavingException] = React.useState(false);
  const [goingOnlineBusy, setGoingOnlineBusy] = React.useState(false);

  const [todayIstIso, setTodayIstIso] = React.useState<string>("");

  React.useEffect(() => {
    setTodayIstIso(getIstDateOffsetIso(0));
  }, []);

  const todayOverrides = React.useMemo(
    () =>
      todayIstIso
        ? exceptions.filter(
            (ex) => ex.date === todayIstIso && ex.type === "Custom Hours"
          )
        : [],
    [exceptions, todayIstIso]
  );

  const handleGoLiveToday = async (mode: "next3h" | "tonight") => {
    if (!onAddException) return;
    setExceptionError(null);
    setGoingOnlineBusy(true);
    try {
      const targetTodayIso = todayIstIso || getIstDateOffsetIso(0);
      let startStr = "19:00";
      let endStr = "22:00";
      if (mode === "next3h") {
        const istOffsetMs = 5.5 * 3600000;
        const startIst = new Date(Date.now() + istOffsetMs + 15 * 60000);
        const startMins = startIst.getUTCHours() * 60 + startIst.getUTCMinutes();
        const roundedStartMins = Math.min(22 * 60, Math.ceil(startMins / 15) * 15);
        const endMins = Math.min(23 * 60 + 45, roundedStartMins + 180);
        startStr = `${String(Math.floor(roundedStartMins / 60)).padStart(2, "0")}:${String(
          roundedStartMins % 60
        ).padStart(2, "0")}`;
        endStr = `${String(Math.floor(endMins / 60)).padStart(2, "0")}:${String(
          endMins % 60
        ).padStart(2, "0")}`;
      }

      const res = await onAddException({
        exceptionDate: targetTodayIso,
        exceptionType: "override",
        startTime: startStr,
        endTime: endStr,
        reason:
          mode === "next3h"
            ? "Available Today — Instant Uber-style Session Window"
            : "Available Tonight IST (Same-Day Override)",
      });
      if (!res.ok) {
        setExceptionError(res.error || "Unable to open same-day window.");
      }
    } finally {
      setGoingOnlineBusy(false);
    }
  };

  // Month Calendar cursor
  const [monthCursor, setMonthCursor] = React.useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Sync live DB props cleanly
  React.useEffect(() => {
    setSlots(weeklySlots);
  }, [weeklySlots]);

  React.useEffect(() => {
    setAcceptDirect(isAcceptingDirectBookings);
  }, [isAcceptingDirectBookings]);

  React.useEffect(() => {
    setAcceptSmart(isAcceptingSmartMatch);
  }, [isAcceptingSmartMatch]);

  const weeklyHours = React.useMemo(
    () =>
      slots
        .filter((s) => s.enabled)
        .reduce((acc, s) => acc + parseHours(s.startTime, s.endTime), 0),
    [slots]
  );

  const handleAddWeeklySlot = () => {
    if (newStart >= newEnd) return;
    setSlots((prev) => [
      ...prev,
      {
        id: `slot-${Date.now()}`,
        dayOfWeek: newDay,
        startTime: newStart,
        endTime: newEnd,
        enabled: true,
      },
    ]);
  };

  const handleToggleSlot = (id: string) => {
    setSlots((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const handleRemoveSlot = (id: string) => {
    setSlots((prev) => prev.filter((s) => s.id !== id));
  };

  const handlePersistWeekly = async () => {
    setIsSavingSlots(true);
    try {
      await onSaveAvailability(slots, {
        isAcceptingDirectBookings: acceptDirect,
        isAcceptingSmartMatch: acceptSmart,
      });
    } finally {
      setIsSavingSlots(false);
    }
  };

  const handleCreateException = async (e: React.FormEvent) => {
    e.preventDefault();
    setExceptionError(null);
    if (!exceptionDate) {
      setExceptionError("Select a date for the exception.");
      return;
    }
    if (!onAddException) return;

    setIsSavingException(true);
    try {
      const res = await onAddException({
        exceptionDate,
        exceptionType,
        startTime: exceptionType === "override" ? overrideStart : undefined,
        endTime: exceptionType === "override" ? overrideEnd : undefined,
        reason: exceptionReason.trim() || undefined,
      });
      if (!res.ok) {
        setExceptionError(res.error || "Unable to save date exception.");
      } else {
        setExceptionDate("");
        setExceptionReason("");
      }
    } finally {
      setIsSavingException(false);
    }
  };

  // Calendar Grid Computation
  const calendarDays = React.useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7; // Monday = 0
    const cells: Array<{ date: Date | null; iso: string }> = [];

    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ date: null, iso: `empty-start-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(year, month, day);
      cells.push({ date: d, iso: formatDateIso(d) });
    }
    return cells;
  }, [monthCursor]);

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <MotionCard className="rounded-2xl border border-[#E7E7EB] bg-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label="Timezone: Asia/Kolkata (IST)" tone="info" />
              <StatusBadge
                label={`${weeklyHours.toFixed(1)} hrs / week active`}
                tone={weeklyHours > 0 ? "success" : "warning"}
              />
            </div>
            <h2 className="mt-2 text-lg font-bold text-[#18181B]">
              Availability Rules & Session Calendar
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#73737C]">
              Manage recurring weekly windows, date-specific blocks or overrides, and inspect upcoming confirmed bookings.
            </p>
          </div>

          <MotionTabs
            layoutId="mentor-availability-mode-tabs"
            size="sm"
            value={viewMode}
            onChange={(mode) => setViewMode(mode)}
            items={[
              { id: "weekly" as const, label: "Weekly Slots", icon: <Clock className="h-3.5 w-3.5" /> },
              { id: "calendar" as const, label: "Month Calendar", icon: <LayoutGrid className="h-3.5 w-3.5" /> },
              { id: "agenda" as const, label: "Agenda & Exceptions", icon: <List className="h-3.5 w-3.5" /> },
            ]}
          />
        </div>

        {/* Standing / Global Booking Mode Switches */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#E7E7EB]">
          <button
            type="button"
            onClick={() => setAcceptDirect((v) => !v)}
            className={`tactile flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
              acceptDirect
                ? "border-emerald-200 bg-emerald-50/60"
                : "border-[#E7E7EB] bg-[#F7F7F8]"
            }`}
          >
            <div>
              <div className="text-xs font-bold text-[#18181B]">
                Accept Direct Bookings
              </div>
              <div className="text-[11px] text-[#73737C]">
                Allow students to book your calendar windows from your public mentor profile.
              </div>
            </div>
            <CheckCircle2
              className={`h-5 w-5 shrink-0 ${
                acceptDirect ? "text-[#16834A]" : "text-zinc-300"
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setAcceptSmart((v) => !v)}
            className={`tactile flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
              acceptSmart
                ? "border-[#C7D2FE] bg-[#EEF2FF]/60"
                : "border-[#E7E7EB] bg-[#F7F7F8]"
            }`}
          >
            <div>
              <div className="text-xs font-bold text-[#18181B]">
                Accept Smart Match Dispatch
              </div>
              <div className="text-[11px] text-[#73737C]">
                Receive priority first-to-claim wave alerts when students match your services.
              </div>
            </div>
            <CheckCircle2
              className={`h-5 w-5 shrink-0 ${
                acceptSmart ? "text-[#5145CD]" : "text-zinc-300"
              }`}
            />
          </button>
        </div>

        {/* Uber-Style Instant Today Availability Bar */}
        {onAddException && (
          <div className="mt-4 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Zap className="h-4 w-4 text-[#5145CD] shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-bold text-[#18181B]">
                  Go Live Today (Instant Booking · {todayIstIso})
                </div>
                <p className="text-[11px] text-[#73737C] mt-0.5">
                  Students can book you within 15 minutes right now just like Uber—even if today isn&apos;t in your weekly schedule yet.
                </p>
                {todayOverrides.length > 0 && (
                  <p className="text-[11px] font-semibold text-[#16834A] mt-1">
                    Active today:{" "}
                    {todayOverrides.map((ov) => ov.customHours || "Custom").join(", ")} IST
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={goingOnlineBusy}
                onClick={() => handleGoLiveToday("next3h")}
                className="tactile tactile-target rounded-xl bg-[#5145CD] hover:bg-[#3828B5] text-white px-3 py-2 text-xs font-bold shadow-xs shadow-[#5145CD]/25 disabled:opacity-50 cursor-pointer"
              >
                {goingOnlineBusy ? "Opening..." : "Open Next 3 Hours Today"}
              </button>
              <button
                type="button"
                disabled={goingOnlineBusy}
                onClick={() => handleGoLiveToday("tonight")}
                className="tactile tactile-target rounded-xl border border-[#C7D2FE] bg-white hover:bg-[#EEF2FF] text-[#3828B5] px-3 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                Open Tonight (19:00–22:00 IST)
              </button>
            </div>
          </div>
        )}
      </MotionCard>

      {/* Mode 1: Recurring Weekly Schedule */}
      {viewMode === "weekly" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#18181B]">
                  Recurring Weekly Windows
                </h3>
                <p className="text-xs text-[#73737C]">
                  Students only see enabled windows after buffer & notice guards.
                </p>
              </div>
              <button
                type="button"
                disabled={isSavingSlots}
                onClick={handlePersistWeekly}
                className="tactile tactile-target inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3828B5] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isSavingSlots ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>Save Schedule to DB</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {ORDERED_DAYS.map((day) => {
                const daySlots = slots.filter((s) => s.dayOfWeek === day);
                return (
                  <div
                    key={day}
                    className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="w-28 text-xs font-bold text-[#18181B]">
                      {day}
                    </div>
                    <div className="flex-1 flex flex-wrap gap-2">
                      {daySlots.length === 0 ? (
                        <span className="text-xs text-[#73737C]">
                          No recurring slots configured
                        </span>
                      ) : (
                        daySlots.map((slot) => (
                          <div
                            key={slot.id}
                            className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1 text-xs ${
                              slot.enabled
                                ? "bg-white border-emerald-300 text-[#18181B]"
                                : "bg-zinc-100 border-[#E7E7EB] text-[#73737C]"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleSlot(slot.id)}
                              className="font-mono font-semibold hover:text-[#5145CD] cursor-pointer"
                              title="Toggle active/paused"
                            >
                              {slot.startTime}–{slot.endTime}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveSlot(slot.id)}
                              className="text-[#73737C] hover:text-[#BA1A1A] cursor-pointer"
                              title="Remove slot"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add Slot & Quick Block Card */}
          <div className="space-y-5">
            <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#18181B]">
                Add Weekly Slot Window
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#73737C] mb-1">
                    Day of Week
                  </label>
                  <select
                    value={newDay}
                    onChange={(e) => setNewDay(e.target.value)}
                    className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs text-[#18181B]"
                  >
                    {ORDERED_DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-[#73737C] mb-1">
                      Start (IST)
                    </label>
                    <input
                      type="time"
                      value={newStart}
                      onChange={(e) => setNewStart(e.target.value)}
                      className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-2.5 py-2 text-xs font-mono text-[#18181B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#73737C] mb-1">
                      End (IST)
                    </label>
                    <input
                      type="time"
                      value={newEnd}
                      onChange={(e) => setNewEnd(e.target.value)}
                      className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-2.5 py-2 text-xs font-mono text-[#18181B]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddWeeklySlot}
                  className="tactile w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#EEF2FF] hover:border-[#C7D2FE] hover:text-[#3828B5] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Window (Remember to Save)</span>
                </button>
              </div>
            </div>

            {/* Date Exception Form */}
            <form
              onSubmit={handleCreateException}
              className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-[#18181B]">
                Block Date / Override Hours
              </h3>
              <div>
                <label className="block text-xs font-medium text-[#73737C] mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={exceptionDate}
                  onChange={(e) => setExceptionDate(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs font-mono text-[#18181B]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#73737C] mb-1">
                  Action Type
                </label>
                <select
                  value={exceptionType}
                  onChange={(e) =>
                    setExceptionType(
                      e.target.value === "override" ? "override" : "blocked"
                    )
                  }
                  className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs text-[#18181B]"
                >
                  <option value="blocked">Block Full Day</option>
                  <option value="override">Custom Hours Override</option>
                </select>
              </div>

              {exceptionType === "override" && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    value={overrideStart}
                    onChange={(e) => setOverrideStart(e.target.value)}
                    className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-2.5 py-2 text-xs font-mono"
                  />
                  <input
                    type="time"
                    value={overrideEnd}
                    onChange={(e) => setOverrideEnd(e.target.value)}
                    className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-2.5 py-2 text-xs font-mono"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#73737C] mb-1">
                  Reason (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Release freeze / Travel"
                  value={exceptionReason}
                  onChange={(e) => setExceptionReason(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs"
                />
              </div>

              {exceptionError && (
                <div className="flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[11px] text-[#BA1A1A]">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{exceptionError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSavingException || !onAddException}
                className="tactile w-full rounded-xl bg-[#18181B] px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 cursor-pointer"
              >
                {isSavingException ? "Checking Conflicts..." : "Save Date Exception"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Mode 2: Interactive Month Calendar */}
      {viewMode === "calendar" && (
        <MotionCard className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#18181B] flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#5145CD]" />
              <span>
                {monthCursor.toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                })}
              </span>
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setMonthCursor(
                    (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)
                  )
                }
                className="tactile rounded-xl border border-[#E7E7EB] p-1.5 hover:bg-[#F7F7F8] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setMonthCursor(
                    (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                  )
                }
                className="tactile rounded-xl border border-[#E7E7EB] p-1.5 hover:bg-[#F7F7F8] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold text-[#73737C]">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((cell) => {
              if (!cell.date) {
                return <div key={cell.iso} className="min-h-[82px]" />;
              }
              const dayName = DAY_NAME_FROM_JS_DAY[cell.date.getDay()];
              const hasRecurring = slots.some(
                (s) => s.enabled && s.dayOfWeek === dayName
              );
              const dayExceptions = exceptions.filter((e) => e.date === cell.iso);
              const dayBookings = bookings.filter((b) =>
                b.scheduledDate.startsWith(cell.iso)
              );
              const isBlocked = dayExceptions.some((e) => e.type === "Unavailable");

              return (
                <div
                  key={cell.iso}
                  onClick={() => {
                    setExceptionDate(cell.iso);
                    setViewMode("weekly");
                  }}
                  className={`min-h-[84px] rounded-xl border p-2 cursor-pointer transition-colors ${
                    isBlocked
                      ? "border-rose-200 bg-rose-50/70"
                      : dayBookings.length > 0
                      ? "border-[#C7D2FE] bg-[#EEF2FF]/60"
                      : hasRecurring
                      ? "border-emerald-200 bg-emerald-50/40"
                      : "border-[#E7E7EB] bg-[#F7F7F8]"
                  }`}
                >
                  <div className="text-xs font-bold font-mono text-[#18181B]">
                    {cell.date.getDate()}
                  </div>
                  <div className="mt-1 space-y-1">
                    {isBlocked && (
                      <div className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#BA1A1A] truncate">
                        Blocked
                      </div>
                    )}
                    {!isBlocked && hasRecurring && (
                      <div className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-[#16834A] truncate">
                        Open Slots
                      </div>
                    )}
                    {dayBookings.map((b) => (
                      <div
                        key={b.id}
                        className="rounded bg-[#5145CD] px-1.5 py-0.5 text-[10px] font-semibold text-white truncate"
                      >
                        {b.scheduledTime} {b.serviceId}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </MotionCard>
      )}

      {/* Mode 3: Agenda & Exceptions List */}
      {viewMode === "agenda" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <MotionCard className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#18181B]">
              Date Exceptions ({exceptions.length})
            </h3>
            {exceptions.length === 0 ? (
              <p className="text-xs text-[#73737C]">
                No blocked dates or custom hour overrides scheduled.
              </p>
            ) : (
              <div className="space-y-2">
                {exceptions.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3.5 py-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#18181B]">
                          {ex.date}
                        </span>
                        <StatusBadge
                          label={ex.type}
                          tone={ex.type === "Unavailable" ? "danger" : "info"}
                        />
                      </div>
                      <p className="mt-1 text-xs text-[#73737C]">
                        {ex.customHours ? `Hours: ${ex.customHours} • ` : ""}
                        {ex.reason || "No note"}
                      </p>
                    </div>
                    {onDeleteException && (
                      <button
                        type="button"
                        onClick={() => onDeleteException(ex.id)}
                        className="rounded-lg p-1.5 text-[#73737C] hover:bg-rose-50 hover:text-[#BA1A1A] cursor-pointer"
                        title="Delete exception"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </MotionCard>

          <MotionCard className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#18181B]">
              Upcoming Confirmed Bookings ({bookings.length})
            </h3>
            {bookings.length === 0 ? (
              <p className="text-xs text-[#73737C]">
                No upcoming sessions booked yet.
              </p>
            ) : (
              <div className="space-y-2">
                {bookings.slice(0, 10).map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#18181B]">
                        {b.studentName} • {b.serviceId}
                      </div>
                      <div className="text-[11px] font-mono text-[#73737C]">
                        {b.scheduledDate} • {b.scheduledTime} ({b.durationMinutes} min)
                      </div>
                    </div>
                    <StatusBadge label={b.status} tone="info" />
                  </div>
                ))}
              </div>
            )}
          </MotionCard>
        </div>
      )}
    </div>
  );
}
