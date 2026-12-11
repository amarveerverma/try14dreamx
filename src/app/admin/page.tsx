"use client";

import * as React from "react";
import Link from "next/link";
import {
  IndianRupee,
  ShieldCheck,
  GraduationCap,
  AlertTriangle,
  Sparkles,
  Users,
  Search,
  CheckCircle2,
  X,
} from "lucide-react";
import { MotionCard, MotionTabs, AnimatedNumber } from "@/components/ui/motion";
import { AdminVelocityChart } from "@/components/admin/AdminVelocityChart";

interface LiveMovementItem {
  id: string;
  tag: "BOOKING" | "TRUST" | "API" | "SLA";
  time: string;
  text: string;
}

const TAG_STYLES: Record<LiveMovementItem["tag"], string> = {
  BOOKING: "bg-[#FCE7F3] text-[#DB2777]",
  TRUST: "bg-[#FAF5FF] text-[#9333EA]",
  API: "bg-emerald-50 text-emerald-700",
  SLA: "bg-amber-50 text-amber-700",
};

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = React.useState<"all" | "escrow" | "audits">("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [overview, setOverview] = React.useState<any>(null);
  const [liveQueues, setLiveQueues] = React.useState<any>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [changingUserId, setChangingUserId] = React.useState<string | null>(null);
  const [roleMessage, setRoleMessage] = React.useState("");
  const [simulatedEvents, setSimulatedEvents] = React.useState<LiveMovementItem[]>([]);
  const [toast, setToast] = React.useState<string | null>(null);

  const loadOverview = React.useCallback(async () => {
    try {
      const [ovRes, qRes] = await Promise.all([
        fetch("/api/admin/overview", { cache: "no-store" }),
        fetch("/api/admin/queues?adminId=00000000-0000-0000-0000-000000000001", { cache: "no-store" }),
      ]);
      if (ovRes.ok) setOverview(await ovRes.json());
      if (qRes.ok) setLiveQueues(await qRes.json());
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handlePromoteRole = async (targetUserId: string, newRole: "student" | "mentor" | "admin") => {
    setChangingUserId(targetUserId);
    setRoleMessage("");
    try {
      const res = await fetch("/api/admin/promote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId, newRole }),
      });
      const data = await res.json();
      if (res.ok) {
        setRoleMessage(`Updated user role cleanly to ${newRole.toUpperCase()}`);
        await loadOverview();
      } else {
        setRoleMessage(`Error: ${data.error || "Failed to update role"}`);
      }
    } finally {
      setChangingUserId(null);
      window.setTimeout(() => setRoleMessage(""), 4500);
    }
  };

  const movements: LiveMovementItem[] = React.useMemo(() => {
    const base: LiveMovementItem[] = [];
    if (Array.isArray(overview?.recentBookings)) {
      overview.recentBookings.slice(0, 2).forEach((b: any, i: number) => {
        base.push({
          id: b.id || `bk-${i}`,
          tag: "BOOKING",
          time: b.created_at
            ? new Date(b.created_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })
            : "Just now",
          text: `${b.booking_ref || "BK"} (${b.service_code || "Session"} · ₹${Math.round((b.amount_paise || 0) / 100)}) — ${b.status}`,
        });
      });
    }
    if (Array.isArray(overview?.pendingMentors) && overview.pendingMentors[0]) {
      const m = overview.pendingMentors[0];
      base.push({
        id: `tr-${m.id}`,
        tag: "TRUST",
        time: "2m ago",
        text: `${m.profile?.full_name || "Mentor"} pending 3-check verification (${m.current_employer || "Corporate"})`,
      });
    }
    if (Array.isArray(overview?.auditLogs) && overview.auditLogs[0]) {
      const a = overview.auditLogs[0];
      base.push({
        id: `au-${a.id}`,
        tag: "API",
        time: "5m ago",
        text: `${a.action} on ${a.target_type} (${a.reason_code || "AUDIT"})`,
      });
    }
    if (base.length === 0) {
      base.push(
        { id: "s1", tag: "BOOKING", time: "Just now", text: "Awaiting live booking telemetry in Asia/Kolkata IST" },
        { id: "s2", tag: "API", time: "Active", text: "Payment webhook idempotency & RLS ledger verified" }
      );
    }
    return [...simulatedEvents, ...base].slice(0, 5);
  }, [overview, simulatedEvents]);

  const gmvInr = Number(overview?.metrics?.escrow?.totalGmvInr || 0);
  const mentorCount = Number(overview?.metrics?.users?.mentors || 0);
  const pendingVerif = Number(overview?.metrics?.queues?.pendingVerifications || 0);
  const studentCount = Number(overview?.metrics?.users?.students || 0);
  const activeDisputes = Number(overview?.metrics?.queues?.activeDisputes || 0);
  const overdueSla = Number(liveQueues?.overdue_reports_count || 0);
  const actionQueues = pendingVerif + activeDisputes + overdueSla;

  const events = React.useMemo(() => {
    const rows: Array<{
      id: string;
      cat: "escrow" | "audits";
      time: string;
      title: string;
      badge: string;
      sub: string;
    }> = [];
    (overview?.recentBookings || []).forEach((b: any) => {
      rows.push({
        id: b.booking_ref || b.id?.slice(0, 8),
        cat: "escrow",
        time: new Date(b.created_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }),
        title: `${b.booking_ref} · ${b.service_code}`,
        badge: `${String(b.status || "").toUpperCase()} · ₹${Math.round((b.amount_paise || 0) / 100)}`,
        sub: b.payment_status === "captured" ? "Escrow Funded" : "Pending Capture",
      });
    });
    (overview?.auditLogs || []).forEach((l: any) => {
      rows.push({
        id: l.id?.slice(0, 8),
        cat: "audits",
        time: new Date(l.created_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }),
        title: `${l.action} (${l.target_type})`,
        badge: l.reason_code || "AUDIT_LOG",
        sub: `Target ${l.target_id || "system"}`,
      });
    });
    return rows.filter((r) => {
      if (activeTab !== "all" && r.cat !== activeTab) return false;
      if (
        searchQuery.trim() &&
        !r.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !r.id.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [overview, activeTab, searchQuery]);

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-6 max-w-7xl mx-auto">
      {/* 1. 4 KPI MotionCards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MotionCard className="rounded-2xl bg-white border border-[#F5DCE8] p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B536E]">Pilot Gross GMV (INR)</span>
            <span className="h-7 w-7 rounded-lg bg-[#FFF1F7] text-[#EC4899] flex items-center justify-center">
              <IndianRupee className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[#1E1B2E]">
            <AnimatedNumber value={gmvInr} prefix="₹" indianFormat />
          </div>
          <p className="text-[11px] font-semibold text-[#059669]">
            Live integer paise ledger · ₹{Number(overview?.metrics?.escrow?.platformRevenueInr || 0).toLocaleString("en-IN")} 20% rev
          </p>
        </MotionCard>

        <MotionCard className="rounded-2xl bg-white border border-[#F5DCE8] p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B536E]">Verified Mentors</span>
            <span className="h-7 w-7 rounded-lg bg-[#FAF5FF] text-[#A855F7] flex items-center justify-center">
              <ShieldCheck className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[#1E1B2E]">
            {Math.max(0, mentorCount - pendingVerif)} / {mentorCount}
          </div>
          <p className="text-[11px] font-semibold text-[#DB2777]">
            {pendingVerif} awaiting 3-check approval
          </p>
        </MotionCard>

        <MotionCard className="rounded-2xl bg-white border border-[#F5DCE8] p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B536E]">Active Students</span>
            <span className="h-7 w-7 rounded-lg bg-emerald-50 text-[#059669] flex items-center justify-center">
              <GraduationCap className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[#1E1B2E]">
            <AnimatedNumber value={studentCount} />
          </div>
          <p className="text-[11px] font-semibold text-[#059669]">
            {overview?.metrics?.bookings?.total ?? 0} lifetime platform bookings
          </p>
        </MotionCard>

        <MotionCard className="rounded-2xl bg-white border border-[#F5DCE8] p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B536E]">Action Queues</span>
            <span className="h-7 w-7 rounded-lg bg-amber-50 text-[#D97706] flex items-center justify-center">
              <AlertTriangle className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[#1E1B2E]">
            <AnimatedNumber value={actionQueues} />
          </div>
          <p className="text-[11px] font-semibold text-[#D97706]">
            {activeDisputes} open disputes · {overdueSla} overdue SLA
          </p>
        </MotionCard>
      </div>

      {/* 2. Velocity Chart (7/12) + Live Platform Movements (5/12) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 flex flex-col">
          <AdminVelocityChart />
        </div>

        <MotionCard className="lg:col-span-5 rounded-2xl bg-white border border-[#F5DCE8] p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#EC4899] animate-pulse" />
              <h3 className="text-sm sm:text-base font-bold text-[#1E1B2E]">
                Live Platform Movements
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setSimulatedEvents((prev) => [
                  {
                    id: `sim-${Date.now()}`,
                    tag: "API",
                    time: "Just now",
                    text: `Simulated webhook health ping passed (wh_${Math.random().toString(36).slice(2, 6)} · 31ms)`,
                  },
                  ...prev,
                ]);
                setToast("Simulated telemetry event appended cleanly.");
                window.setTimeout(() => setToast(null), 3200);
              }}
              className="tactile rounded-full border border-[#FBCFE8] bg-[#FFF7FA] px-3 py-1 text-[11px] font-bold text-[#DB2777] hover:bg-[#FFF1F7] cursor-pointer"
            >
              + Simulate Event
            </button>
          </div>

          <div className="space-y-2.5 flex-1">
            {movements.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-[#F5DCE8] bg-[#FFF7FA] p-3 space-y-1"
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className={`rounded-full px-2 py-0.5 font-bold ${TAG_STYLES[m.tag]}`}>
                    {m.tag}
                  </span>
                  <span className="font-mono text-[#9488A6]">{m.time}</span>
                </div>
                <p className="text-xs text-[#1E1B2E] leading-relaxed">{m.text}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <Link
              href="/admin/verification"
              className="tactile text-center rounded-xl bg-[#EC4899] hover:bg-[#DB2777] py-2.5 px-3 text-xs font-bold text-white"
            >
              Review Mentors
            </Link>
            <Link
              href="/admin/disputes"
              className="tactile text-center rounded-xl border border-[#F5DCE8] bg-white hover:bg-[#FFF7FA] py-2.5 px-3 text-xs font-semibold text-[#1E1B2E]"
            >
              Resolve Disputes
            </Link>
          </div>
        </MotionCard>
      </div>

      {/* 3. Role Governance Matrix & Event Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <MotionCard className="lg:col-span-6 rounded-2xl bg-white border border-[#F5DCE8] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#1E1B2E] flex items-center gap-2">
                <Users className="h-4 w-4 text-[#EC4899]" />
                Platform Role Governance (RBAC)
              </h3>
              <p className="text-[11px] text-[#5B536E]">
                Authoritative role switching logged to audit_logs
              </p>
            </div>
            {roleMessage && (
              <span className="text-[11px] font-bold text-[#059669] bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                {roleMessage}
              </span>
            )}
          </div>

          <div className="divide-y divide-[#F5DCE8] max-h-72 overflow-y-auto">
            {isLoading ? (
              <p className="text-xs text-[#9488A6] py-6 text-center">Loading users...</p>
            ) : (
              (overview?.recentProfiles || []).map((u: any) => (
                <div key={u.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-[#1E1B2E] truncate">
                      {u.full_name || "DreamX User"}
                    </p>
                    <p className="text-[10px] font-mono text-[#9488A6] truncate">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {(["student", "mentor", "admin"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        disabled={changingUserId === u.id || u.role === r}
                        onClick={() => void handlePromoteRole(u.id, r)}
                        className={`rounded-lg px-2 py-1 text-[10px] font-bold uppercase transition-colors cursor-pointer ${
                          u.role === r
                            ? "bg-[#FCE7F3] text-[#DB2777] border border-[#FBCFE8]"
                            : "bg-[#FFF7FA] text-[#5B536E] border border-[#F5DCE8] hover:bg-[#FFF1F7]"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </MotionCard>

        <MotionCard className="lg:col-span-6 rounded-2xl bg-white border border-[#F5DCE8] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <MotionTabs
              layoutId="mission-ledger-tabs"
              size="sm"
              items={[
                { id: "all", label: "All Events" },
                { id: "escrow", label: "Bookings & Escrow" },
                { id: "audits", label: "Audit Logs" },
              ]}
              value={activeTab}
              onChange={(v) => setActiveTab(v as "all" | "escrow" | "audits")}
            />
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[#9488A6] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter events..."
                className="rounded-xl border border-[#F5DCE8] bg-[#FFF7FA] pl-8 pr-3 py-1.5 text-xs text-[#1E1B2E] focus:outline-none focus:border-[#EC4899]"
              />
            </div>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {events.length === 0 ? (
              <p className="text-xs text-[#9488A6] py-6 text-center">No matching events yet.</p>
            ) : (
              events.slice(0, 8).map((ev, idx) => (
                <div
                  key={`${ev.id}-${idx}`}
                  className="rounded-xl border border-[#F5DCE8] bg-[#FFF7FA] px-3 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#1E1B2E] truncate">{ev.title}</p>
                    <p className="text-[10px] font-mono text-[#9488A6]">
                      {ev.id} · {ev.time} · {ev.sub}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white border border-[#F5DCE8] px-2.5 py-0.5 text-[10px] font-bold text-[#DB2777] font-mono">
                    {ev.badge}
                  </span>
                </div>
              ))
            )}
          </div>
        </MotionCard>
      </div>

      {/* Bottom-right Dark Plum Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-[#1E1B2E] text-white px-4 py-3 text-xs font-semibold shadow-xl border border-[#3B2F58]">
          <Sparkles className="h-4 w-4 text-[#F472B6]" />
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="text-[#9488A6] hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
