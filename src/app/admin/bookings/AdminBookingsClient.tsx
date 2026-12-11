"use client";

import * as React from "react";
import { RefreshCw, Sparkles, Lock } from "lucide-react";
import { MotionCard, MotionTabs } from "@/components/ui/motion";

interface AdminBookingRow {
  id: string;
  bookingRef: string;
  serviceCode: string;
  mode: string;
  isAnonymous: boolean;
  candidateAlias: string | null;
  studentName: string;
  mentorName: string;
  sessionStart: string | null;
  amountPaise: number;
  status: string;
  paymentStatus: string;
  briefStatus: string;
}

export function AdminBookingsClient() {
  const [bookings, setBookings] = React.useState<AdminBookingRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState("all");
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  const loadBookings = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/bookings", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && Array.isArray(json.bookings)) {
        setBookings(json.bookings);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const runAction = async (bookingId: string, action: "nudge_sla" | "mark_completed") => {
    setBusyId(bookingId);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          action,
          reason: action === "nudge_sla" ? "OPS_SLA_REMINDER_SENT" : "OPS_VERIFIED_COMPLETION",
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setToast(
          action === "nudge_sla"
            ? "Sent 48h deliverable SLA nudge notification & logged audit."
            : "Marked booking completed & logged audit."
        );
        await loadBookings();
      } else {
        setToast(json.error || "Action failed.");
      }
    } finally {
      setBusyId(null);
      window.setTimeout(() => setToast(null), 4000);
    }
  };

  const filtered = bookings.filter((b) => {
    if (filter === "anonymous") return b.isAnonymous;
    if (filter === "async") return b.serviceCode.startsWith("A") || b.serviceCode === "V01";
    if (filter === "smart") return b.mode.includes("Smart");
    return true;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-7xl mx-auto">
      {/* Top PRD Policy Strip */}
      <div className="rounded-2xl border border-[#FBCFE8] bg-[#FFF1F7] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="rounded-full bg-[#FCE7F3] text-[#DB2777] px-3 py-1">Wave 2 at 30 min</span>
          <span className="rounded-full bg-[#FAF5FF] text-[#9333EA] px-3 py-1">
            2h Timeout = Student Choice (Slot or 100% Refund)
          </span>
          <span className="rounded-full bg-emerald-50 text-[#059669] px-3 py-1">
            Report SLA = 48 hours
          </span>
          <span className="rounded-full bg-amber-50 text-[#D97706] px-3 py-1">
            Pre-Session Brief Gate T-10m
          </span>
        </div>
        <button
          type="button"
          onClick={() => void loadBookings()}
          className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1B2E] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <MotionTabs
        layoutId="admin-bookings-tabs"
        items={[
          { id: "all", label: `All Bookings (${bookings.length})` },
          { id: "smart", label: "Smart Match Waves" },
          { id: "async", label: "Async Roast & V01 Fix Verify" },
          { id: "anonymous", label: "Anonymous Mode" },
        ]}
        value={filter}
        onChange={setFilter}
      />

      <div className="space-y-3">
        {loading ? (
          <MotionCard className="rounded-2xl bg-white border border-[#F5DCE8] p-8 text-center text-xs text-[#9488A6]">
            Loading bookings &amp; Smart Match wave queue...
          </MotionCard>
        ) : filtered.length === 0 ? (
          <MotionCard className="rounded-2xl bg-white border border-[#F5DCE8] p-8 text-center text-xs text-[#9488A6]">
            No bookings in this filter view.
          </MotionCard>
        ) : (
          filtered.map((b) => (
            <MotionCard
              key={b.id}
              className="rounded-2xl bg-white border border-[#F5DCE8] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#FBCFE8] bg-[#FFF1F7] px-2.5 py-0.5 text-[11px] font-bold font-mono text-[#DB2777]">
                    {b.bookingRef}
                  </span>
                  <span className="text-sm font-bold text-[#1E1B2E]">
                    {b.serviceCode} · ₹{Math.round(b.amountPaise / 100).toLocaleString("en-IN")}
                  </span>
                  <span className="rounded-full border border-[#F5DCE8] bg-[#FFF7FA] px-2.5 py-0.5 text-[10px] font-semibold text-[#5B536E]">
                    {b.mode}
                  </span>
                  {b.isAnonymous && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF5FF] border border-[#E9D5FF] px-2.5 py-0.5 text-[10px] font-bold text-[#9333EA]">
                      <Lock className="h-3 w-3" />
                      Anonymous Mode
                    </span>
                  )}
                </div>
                <p className="text-xs font-mono text-[#5B536E]">
                  {b.studentName} → {b.mentorName} ·{" "}
                  {b.sessionStart
                    ? new Date(b.sessionStart).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }) + " IST"
                    : "Async Slot-Free"}{" "}
                  · Brief: {b.briefStatus}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                    b.status === "completed"
                      ? "bg-emerald-50 text-[#059669]"
                      : b.status === "cancelled" || b.status === "refunded"
                      ? "bg-red-50 text-[#DC2626]"
                      : "bg-[#FAF5FF] text-[#9333EA]"
                  }`}
                >
                  {b.status}
                </span>
                <button
                  type="button"
                  disabled={busyId === b.id}
                  onClick={() => void runAction(b.id, "nudge_sla")}
                  className="tactile rounded-full border border-[#FBCFE8] bg-[#FFF7FA] hover:bg-[#FFF1F7] px-3 py-1 text-[11px] font-bold text-[#DB2777] cursor-pointer"
                >
                  Nudge Mentor SLA
                </button>
                {b.status !== "completed" && (
                  <button
                    type="button"
                    disabled={busyId === b.id}
                    onClick={() => void runAction(b.id, "mark_completed")}
                    className="tactile rounded-full bg-[#EC4899] hover:bg-[#DB2777] px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                  >
                    Mark Completed
                  </button>
                )}
              </div>
            </MotionCard>
          ))
        )}
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-[#1E1B2E] text-white px-4 py-3 text-xs font-semibold shadow-xl border border-[#3B2F58]">
          <Sparkles className="h-4 w-4 text-[#F472B6]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
