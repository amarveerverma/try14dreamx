"use client";

import * as React from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import type {
  AvailabilityExceptionEntry,
  OnboardingDraftFormState,
} from "./types";

interface Step8AvailabilityProps {
  state: OnboardingDraftFormState;
  exceptions: AvailabilityExceptionEntry[];
  onChange: (patch: Partial<OnboardingDraftFormState>) => void;
  onSyncAvailabilityToDb: () => Promise<{ ok: boolean; error?: string }>;
  onAddException: (payload: {
    exceptionDate: string;
    exceptionType: "blocked" | "override";
    startTime?: string;
    endTime?: string;
    reason?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteException: (exceptionId: string) => Promise<void>;
}

const WEEKDAYS = [
  { day: 1, label: "Monday", short: "Mon" },
  { day: 2, label: "Tuesday", short: "Tue" },
  { day: 3, label: "Wednesday", short: "Wed" },
  { day: 4, label: "Thursday", short: "Thu" },
  { day: 5, label: "Friday", short: "Fri" },
  { day: 6, label: "Saturday", short: "Sat" },
  { day: 0, label: "Sunday", short: "Sun" },
];

const TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Dubai",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "UTC",
];

export function Step8Availability({
  state,
  exceptions,
  onChange,
  onSyncAvailabilityToDb,
  onAddException,
  onDeleteException,
}: Step8AvailabilityProps) {
  const [savingSlots, setSavingSlots] = React.useState(false);
  const [slotStatus, setSlotStatus] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Date exceptions state
  const [exDate, setExDate] = React.useState("");
  const [exType, setExType] = React.useState<"blocked" | "override">("blocked");
  const [exStart, setExStart] = React.useState("18:00");
  const [exEnd, setExEnd] = React.useState("20:00");
  const [exReason, setExReason] = React.useState("");
  const [exBusy, setExBusy] = React.useState(false);
  const [exError, setExError] = React.useState<string | null>(null);

  const handleSaveSlotsNow = async () => {
    setSlotStatus(null);
    setSavingSlots(true);
    try {
      const res = await onSyncAvailabilityToDb();
      if (res.ok) {
        setSlotStatus({
          type: "success",
          text: "Weekly availability rules saved to database.",
        });
      } else {
        setSlotStatus({
          type: "error",
          text: res.error || "Failed to save availability.",
        });
      }
    } finally {
      setSavingSlots(false);
    }
  };

  const handleCreateException = async (e: React.FormEvent) => {
    e.preventDefault();
    setExError(null);
    if (!exDate) {
      setExError("Select a date for the exception.");
      return;
    }
    setExBusy(true);
    try {
      const res = await onAddException({
        exceptionDate: exDate,
        exceptionType: exType,
        startTime: exType === "override" ? exStart : undefined,
        endTime: exType === "override" ? exEnd : undefined,
        reason: exReason.trim() || undefined,
      });
      if (!res.ok) {
        setExError(res.error || "Unable to add date exception.");
      } else {
        setExDate("");
        setExReason("");
      }
    } finally {
      setExBusy(false);
    }
  };

  // Next 7-day Availability Preview anchored in the mentor's selected timezone (avoids UTC midnight skew)
  const upcomingPreviewDays = React.useMemo(() => {
    const tz = state.timezone || "Asia/Kolkata";
    let todayIso: string;
    try {
      todayIso = new Intl.DateTimeFormat("en-CA", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
    } catch {
      todayIso = new Intl.DateTimeFormat("en-CA", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
    }

    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(`${todayIso}T12:00:00Z`);
      dt.setUTCDate(dt.getUTCDate() + i);
      const iso = dt.toISOString().slice(0, 10);
      const jsDay = dt.getUTCDay();
      const baseLabel = dt.toLocaleDateString("en-IN", {
        timeZone: "UTC",
        weekday: "short",
        month: "short",
        day: "numeric",
      });
      const dayLabel = i === 0 ? `Today (${baseLabel})` : baseLabel;
      const ex = exceptions.find((x) => x.exception_date === iso);
      const daySlots = state.availabilitySlots.filter(
        (s) => s.day_of_week === jsDay && s.is_active !== false
      );
      return { iso, dayLabel, ex, daySlots };
    });
  }, [exceptions, state.availabilitySlots, state.timezone]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#e7e7eb]">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6b4c3b] bg-[#f6f1ed] px-2.5 py-0.5 rounded-full">
            Step 8 of 10 • Scheduling &amp; Exceptions
          </span>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#171717] mt-2">
            Availability
          </h2>
          <p className="text-xs sm:text-sm text-[#66666f] mt-1">
            Set your recurring weekly session windows, timezone, date blocks, and Smart Match alerts.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveSlotsNow}
          disabled={savingSlots}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145cd] px-4 py-2 text-xs font-bold text-white hover:bg-[#4035b3] self-start shrink-0 disabled:opacity-50"
        >
          {savingSlots ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>Save Schedule</span>
        </button>
      </div>

      {slotStatus && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
            slotStatus.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{slotStatus.text}</span>
        </div>
      )}

      {/* Timezone & Capacity Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="avail-timezone"
            className="block text-xs font-bold text-[#171717] mb-1.5"
          >
            Display &amp; Booking Timezone *
          </label>
          <select
            id="avail-timezone"
            value={state.timezone}
            onChange={(e) => onChange({ timezone: e.target.value })}
            className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2.5 text-xs font-semibold text-[#171717]"
          >
            {TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz} {tz === "Asia/Kolkata" ? "(IST • Platform Default)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex justify-between text-xs font-bold text-[#171717] mb-1.5">
            <span>Weekly Mentoring Commitment</span>
            <span className="text-[#5145cd]">{state.weeklyHours} hrs / wk</span>
          </div>
          <input
            type="range"
            min={2}
            max={25}
            value={state.weeklyHours}
            onChange={(e) => onChange({ weeklyHours: Number(e.target.value) })}
            className="w-full accent-[#5145cd] mt-2"
          />
        </div>
      </div>

      <label className="flex items-start gap-3 rounded-2xl border border-[#e7e7eb] bg-[#fafafc] p-4 cursor-pointer text-xs">
        <input
          type="checkbox"
          checked={state.smartMatchOptIn}
          onChange={(e) => onChange({ smartMatchOptIn: e.target.checked })}
          className="mt-0.5"
        />
        <div>
          <div className="font-bold text-[#171717]">
            Enable Smart Match Priority Dispatch Alerts
          </div>
          <div className="text-[#66666f] mt-0.5">
            Receive instant wave offers matching your qualified services and domain expertise.
          </div>
        </div>
      </label>

      {/* Weekly Recurring Windows */}
      <div className="rounded-2xl border border-[#e7e7eb] bg-white p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#171717]">
              Weekly Recurring Time Slots ({state.availabilitySlots.length})
            </h3>
            <p className="text-[11px] text-[#66666f]">
              Add windows across Monday–Sunday in {state.timezone}. Include today&apos;s weekday so students can book you immediately once verified.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const todayDow = new Date(Date.now() + 5.5 * 3600000).getUTCDay();
                const existsToday = state.availabilitySlots.some((s) => s.day_of_week === todayDow);
                if (!existsToday) {
                  onChange({
                    availabilitySlots: [
                      {
                        day_of_week: todayDow,
                        start_time: "08:00:00",
                        end_time: "22:00:00",
                        is_active: true,
                      },
                      ...state.availabilitySlots,
                    ],
                  });
                }
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <Plus className="h-3.5 w-3.5" /> Add Today&apos;s Window
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  availabilitySlots: [
                    ...state.availabilitySlots,
                    {
                      day_of_week: 3,
                      start_time: "19:00:00",
                      end_time: "21:00:00",
                      is_active: true,
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-1.5 text-xs font-bold text-[#5145cd] hover:bg-zinc-100"
            >
              <Plus className="h-3.5 w-3.5" /> Add Time Slot
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {state.availabilitySlots.map((slot, idx) => (
            <div
              key={idx}
              className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center rounded-xl border border-[#e7e7eb] bg-[#fafafc] p-3"
            >
              <select
                value={slot.day_of_week}
                onChange={(e) =>
                  onChange({
                    availabilitySlots: state.availabilitySlots.map((row, i) =>
                      i === idx
                        ? { ...row, day_of_week: Number(e.target.value) }
                        : row
                    ),
                  })
                }
                className="rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-2 text-xs font-semibold"
              >
                {WEEKDAYS.map((w) => (
                  <option key={w.day} value={w.day}>
                    {w.label}
                  </option>
                ))}
              </select>

              <input
                type="time"
                value={slot.start_time.slice(0, 5)}
                onChange={(e) =>
                  onChange({
                    availabilitySlots: state.availabilitySlots.map((row, i) =>
                      i === idx
                        ? { ...row, start_time: `${e.target.value}:00` }
                        : row
                    ),
                  })
                }
                className="rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-2 text-xs"
              />

              <input
                type="time"
                value={slot.end_time.slice(0, 5)}
                onChange={(e) =>
                  onChange({
                    availabilitySlots: state.availabilitySlots.map((row, i) =>
                      i === idx
                        ? { ...row, end_time: `${e.target.value}:00` }
                        : row
                    ),
                  })
                }
                className="rounded-lg border border-[#e7e7eb] bg-white px-2.5 py-2 text-xs"
              />

              <label className="inline-flex items-center gap-1.5 text-xs font-semibold justify-center">
                <input
                  type="checkbox"
                  checked={slot.is_active !== false}
                  onChange={(e) =>
                    onChange({
                      availabilitySlots: state.availabilitySlots.map((row, i) =>
                        i === idx ? { ...row, is_active: e.target.checked } : row
                      ),
                    })
                  }
                />
                Active
              </label>

              <button
                type="button"
                onClick={() =>
                  onChange({
                    availabilitySlots: state.availabilitySlots.filter(
                      (_, i) => i !== idx
                    ),
                  })
                }
                className="inline-flex items-center justify-end gap-1 text-xs font-semibold text-rose-600 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Date Exceptions & Blocked Dates + 7-Day Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={handleCreateException}
          className="rounded-2xl border border-[#e7e7eb] bg-white p-5 space-y-3.5"
        >
          <h3 className="text-sm font-extrabold text-[#171717]">
            Date Exceptions &amp; Blocked Dates
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#66666f] mb-1">
                Date
              </label>
              <input
                type="date"
                value={exDate}
                onChange={(e) => setExDate(e.target.value)}
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#66666f] mb-1">
                Exception Type
              </label>
              <select
                value={exType}
                onChange={(e) =>
                  setExType(
                    e.target.value === "override" ? "override" : "blocked"
                  )
                }
                className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs"
              >
                <option value="blocked">Block Full Date</option>
                <option value="override">Custom Hours Override</option>
              </select>
            </div>
          </div>

          {exType === "override" && (
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="time"
                value={exStart}
                onChange={(e) => setExStart(e.target.value)}
                className="rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs"
              />
              <input
                type="time"
                value={exEnd}
                onChange={(e) => setExEnd(e.target.value)}
                className="rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs"
              />
            </div>
          )}

          <input
            type="text"
            placeholder="Reason (optional, e.g., On-call / Travel)"
            value={exReason}
            onChange={(e) => setExReason(e.target.value)}
            className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs"
          />

          {exError && (
            <div className="flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[11px] text-rose-800">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{exError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={exBusy}
            className="w-full rounded-xl bg-[#171717] py-2 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {exBusy ? "Saving..." : "Add Exception"}
          </button>

          {exceptions.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-[#e7e7eb]">
              {exceptions.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-lg bg-[#fafafc] border border-[#e7e7eb] px-3 py-1.5 text-[11px]"
                >
                  <span>
                    <strong className="font-mono">{ex.exception_date}</strong> •{" "}
                    {ex.exception_type === "blocked"
                      ? "Blocked"
                      : `${ex.start_time?.slice(0, 5)}–${ex.end_time?.slice(0, 5)}`}
                    {ex.reason ? ` (${ex.reason})` : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onDeleteException(ex.id)}
                    className="text-rose-600 hover:underline font-semibold"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>

        {/* Live 7-Day Preview */}
        <div className="rounded-2xl border border-[#e7e7eb] bg-[#fafafc] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#171717]">
            <Calendar className="h-4 w-4 text-[#5145cd]" />
            <span>Upcoming 7-Day Availability Preview</span>
          </div>
          <div className="space-y-2">
            {upcomingPreviewDays.map((d) => (
              <div
                key={d.iso}
                className="flex items-center justify-between rounded-xl border border-[#e7e7eb] bg-white px-3.5 py-2 text-xs"
              >
                <span className="font-bold text-[#171717]">{d.dayLabel}</span>
                {d.ex?.exception_type === "blocked" ? (
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                    Blocked {d.ex.reason ? `• ${d.ex.reason}` : ""}
                  </span>
                ) : d.ex?.exception_type === "override" ? (
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-[#5145cd]">
                    Override {d.ex.start_time?.slice(0, 5)}–
                    {d.ex.end_time?.slice(0, 5)}
                  </span>
                ) : d.daySlots.length > 0 ? (
                  <span className="font-mono text-[11px] font-semibold text-[#16834a]">
                    {d.daySlots
                      .map(
                        (s) => `${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}`
                      )
                      .join(", ")}
                  </span>
                ) : (
                  <span className="text-[11px] text-[#8b8b95]">Unavailable</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
