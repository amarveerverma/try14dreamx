"use client";

import * as React from "react";
import { Calendar, CheckCircle2, Clock, RefreshCw } from "lucide-react";
import { MotionCard, MotionTabs, TactileButton } from "@/components/ui/motion";

type FilterState = "all" | "completed" | "scheduled";

interface CalendarSession {
  id: string;
  day: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
  title: string;
  mentor: string;
  timeIst: string;
  priceInr: number;
  status: "Completed" | "Scheduled";
  note: string;
}

const INITIAL_CALENDAR: CalendarSession[] = [
  {
    id: "cal-mon",
    day: "Mon",
    title: "Resume X-Ray",
    mentor: "Kabir · Razorpay",
    timeIst: "19:30 IST",
    priceInr: 499,
    status: "Completed",
    note: "48h scorecard delivered with 4 X-Y-Z metric rewrites.",
  },
  {
    id: "cal-tue",
    day: "Tue",
    title: "LinkedIn Signal",
    mentor: "Ananya · Flipkart",
    timeIst: "20:00 IST",
    priceInr: 299,
    status: "Completed",
    note: "Featured repo cards & headline keywords synchronized.",
  },
  {
    id: "cal-wed",
    day: "Wed",
    title: "Mock DSA Loop",
    mentor: "Siddharth · Google",
    timeIst: "20:30 IST",
    priceInr: 999,
    status: "Scheduled",
    note: "Live coding + complexity optimization telemetry check.",
  },
  {
    id: "cal-thu",
    day: "Thu",
    title: "System Design",
    mentor: "Rohan · Uber",
    timeIst: "21:00 IST",
    priceInr: 1299,
    status: "Scheduled",
    note: "Partitioning, idempotency & caching HLD whiteboarding.",
  },
  {
    id: "cal-fri",
    day: "Fri",
    title: "GitHub Proof",
    mentor: "Meera · Atlassian",
    timeIst: "19:00 IST",
    priceInr: 599,
    status: "Scheduled",
    note: "Production ADR walkthrough & CI quality benchmark.",
  },
  {
    id: "cal-sat",
    day: "Sat",
    title: "Leadership Mock",
    mentor: "Vikram · Microsoft",
    timeIst: "11:00 IST",
    priceInr: 799,
    status: "Scheduled",
    note: "STAR ownership framing & conflict debrief session.",
  },
  {
    id: "cal-sun",
    day: "Sun",
    title: "Readiness Re-Score",
    mentor: "DreamX Engine",
    timeIst: "18:00 IST",
    priceInr: 0,
    status: "Completed",
    note: "8-dimension score refreshed cleanly from weekly proof.",
  },
];

export function WeeklyCalendarSection() {
  const [filter, setFilter] = React.useState<FilterState>("all");
  const [sessions, setSessions] = React.useState<CalendarSession[]>(INITIAL_CALENDAR);
  const [selectedId, setSelectedId] = React.useState<string>("cal-wed");

  const visibleSessions = sessions.filter((s) => {
    if (filter === "completed") return s.status === "Completed";
    if (filter === "scheduled") return s.status === "Scheduled";
    return true;
  });

  const activeSession =
    sessions.find((s) => s.id === selectedId) || visibleSessions[0] || sessions[0];

  const toggleStatus = (id: string) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, status: s.status === "Completed" ? "Scheduled" : "Completed" }
          : s
      )
    );
  };

  return (
    <section id="ist-calendar" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-10 bg-[#FCFCFD]">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#6366F1]">
              Weekly IST Schedule
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
              Mon–Sun IST session cadence.
            </h2>
          </div>

          <MotionTabs
            layoutId="weekly-calendar-filter"
            value={filter}
            onChange={setFilter}
            items={[
              { id: "all", label: "All", badge: sessions.length },
              {
                id: "completed",
                label: "Completed",
                badge: sessions.filter((s) => s.status === "Completed").length,
              },
              {
                id: "scheduled",
                label: "Scheduled",
                badge: sessions.filter((s) => s.status === "Scheduled").length,
              },
            ]}
          />
        </div>

        {/* Interactive Mon–Sun Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {sessions.map((item) => {
            const matchesFilter =
              filter === "all" ||
              (filter === "completed" && item.status === "Completed") ||
              (filter === "scheduled" && item.status === "Scheduled");
            const isSelected = activeSession.id === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`tactile text-left rounded-2xl border p-3.5 space-y-2.5 transition-all cursor-pointer ${
                  !matchesFilter ? "opacity-40" : "opacity-100"
                } ${
                  isSelected
                    ? "border-[#6366F1] bg-[#EEF2FF]/75 shadow-[0_6px_18px_-4px_rgba(99,102,241,0.22)]"
                    : "border-[#E2E8F0] bg-white hover:border-[#6366F1]/40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-[#0F172A]">
                    {item.day}
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      item.status === "Completed" ? "bg-[#10B981]" : "bg-[#6366F1]"
                    }`}
                  />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-[#0F172A] truncate">{item.title}</div>
                  <div className="text-[11px] text-[#475569] truncate">{item.timeIst}</div>
                </div>
                <div className="font-mono text-[10px] font-bold text-[#4F46E5]">
                  {item.priceInr === 0 ? "Included" : `₹${item.priceInr.toLocaleString("en-IN")}`}
                </div>
              </button>
            );
          })}
        </div>

        {/* Clickable Detail Bar + Live Status Toggle */}
        <MotionCard className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#6366F1] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-[#0F172A]">
                  {activeSession.day} · {activeSession.title}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    activeSession.status === "Completed"
                      ? "bg-[#ECFDF5] text-[#065F46]"
                      : "bg-[#EEF2FF] text-[#4F46E5]"
                  }`}
                >
                  {activeSession.status === "Completed" ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <Clock className="w-3 h-3" />
                  )}
                  <span>{activeSession.status}</span>
                </span>
              </div>
              <p className="text-xs text-[#475569]">
                <strong className="text-[#0F172A]">{activeSession.mentor}</strong> ·{" "}
                {activeSession.timeIst} — {activeSession.note}
              </p>
            </div>
          </div>

          <TactileButton
            variant="secondary"
            size="sm"
            onClick={() => toggleStatus(activeSession.id)}
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#6366F1]" />
            <span>
              Mark as {activeSession.status === "Completed" ? "Scheduled" : "Completed"}
            </span>
          </TactileButton>
        </MotionCard>
      </div>
    </section>
  );
}
