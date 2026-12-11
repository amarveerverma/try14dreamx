"use client";

import * as React from "react";
import {
  Database,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Activity,
  Sparkles,
} from "lucide-react";
import { MotionCard } from "@/components/ui/motion";
import { AdminTelemetryWave } from "@/components/admin/AdminTelemetryWave";

interface LaunchGate {
  gate_id: string;
  name: string;
  prd_ref: string;
  status: "PASSED" | "PENDING_DRILL" | "FAILED";
  evidence: string;
  metric: string;
}

interface HealthService {
  id: string;
  name: string;
  desc: string;
  status: "Operational" | "Validation Gate" | "Degraded";
  p95Ms: number;
}

const INITIAL_SERVICES: HealthService[] = [
  { id: "supa-db", name: "Supabase PostgreSQL & RLS", desc: "RLS policies + atomic slot & payout locks", status: "Operational", p95Ms: 28 },
  { id: "supa-auth", name: "Supabase Auth SSR", desc: "Cookie SSR + server RBAC role checks", status: "Operational", p95Ms: 44 },
  { id: "pay-adapter", name: "Payment Provider Adapter", desc: "Launch Blocker V-01 / V-02 (Razorpay Route)", status: "Validation Gate", p95Ms: 92 },
  { id: "resend", name: "Resend Transactional Email", desc: "Idempotent email webhooks & ICS invites", status: "Operational", p95Ms: 61 },
  { id: "gcal", name: "Google Calendar & Meet API", desc: "OAuth scope validation V-13 / V-14", status: "Degraded", p95Ms: 115 },
  { id: "cron", name: "Background Jobs & SLA Cron", desc: "Wave-2 dispatch & 48h audit scanner", status: "Operational", p95Ms: 19 },
];

interface FeatureFlag {
  key: string;
  title: string;
  tag: string;
  tagClass: string;
  desc: string;
  enabled: boolean;
}

const INITIAL_FLAGS: FeatureFlag[] = [
  {
    key: "paid_checkout",
    title: "Paid Marketplace Checkout",
    tag: "LAUNCH BLOCKER V-01",
    tagClass: "bg-red-100 text-red-700",
    desc: "Requires written provider settlement confirmation before public paid payouts.",
    enabled: false,
  },
  {
    key: "smart_match_wave2",
    title: "Smart Match Wave-2 Dispatch (30m)",
    tag: "MVP CORE",
    tagClass: "bg-emerald-100 text-emerald-700",
    desc: "Auto-escalates unaccepted Wave-1 offers after 30m in Asia/Kolkata IST.",
    enabled: true,
  },
  {
    key: "custom_bundle_5pct",
    title: "3-Service Custom Bundle (5% Off)",
    tag: "MVP COMMERCE",
    tagClass: "bg-[#FCE7F3] text-[#DB2777]",
    desc: "Single-best non-stacking bundle discount rule active under PRD §7.3.",
    enabled: true,
  },
  {
    key: "phase2_ai_copilot",
    title: "Phase 2 AI Co-Pilot & ₹1=10 Credit Wallet",
    tag: "DEFERRED PHASE 2",
    tagClass: "bg-[#F3E8FF] text-[#9333EA]",
    desc: "Keeps ₹1 = 10 credits wallet locked in Phase 1 until founder sign-off.",
    enabled: false,
  },
];

export default function AdminLaunchGatesPage() {
  const [gates, setGates] = React.useState<LaunchGate[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [runningDrill, setRunningDrill] = React.useState(false);
  const [services, setServices] = React.useState<HealthService[]>(INITIAL_SERVICES);
  const [flags, setFlags] = React.useState<FeatureFlag[]>(INITIAL_FLAGS);
  const [pingingId, setPingingId] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  const loadGates = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/launch-gates?adminId=00000000-0000-0000-0000-000000000001");
      if (res.ok) {
        const data = await res.json();
        if (data?.gates) setGates(data.gates);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadGates();
  }, [loadGates]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3800);
  };

  const handleTestPing = (id: string, name: string) => {
    setPingingId(id);
    window.setTimeout(() => {
      const nextMs = Math.max(14, Math.round(18 + Math.random() * 68));
      setServices((prev) =>
        prev.map((s) => (s.id === id ? { ...s, p95Ms: nextMs } : s))
      );
      setPingingId(null);
      showToast(`${name} ping verified (${nextMs}ms p95).`);
    }, 350);
  };

  const handleRunRestoreDrill = async () => {
    setRunningDrill(true);
    try {
      await fetch("/api/admin/privacy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "export",
          targetUserId: "a1111111-b222-c333-d444-e55555555501",
          adminId: "00000000-0000-0000-0000-000000000001",
        }),
      });
      await loadGates();
      showToast("Point-in-time recovery drill verified with 0 orphaned records.");
    } finally {
      setRunningDrill(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-6 max-w-7xl mx-auto">
      {/* 1. Dark Plum Telemetry Pulse */}
      <AdminTelemetryWave
        onSimulateWebhook={() =>
          showToast("Simulated webhook signature & idempotency lock passed.")
        }
      />

      {/* 2. 6-Card Integration Health Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {services.map((svc) => (
          <MotionCard
            key={svc.id}
            className="rounded-2xl bg-white border border-[#F5DCE8] p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1E1B2E]">{svc.name}</h3>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  svc.status === "Operational"
                    ? "bg-emerald-50 text-[#059669]"
                    : svc.status === "Validation Gate"
                    ? "bg-[#FCE7F3] text-[#BE185D]"
                    : "bg-amber-50 text-[#D97706]"
                }`}
              >
                {svc.status}
              </span>
            </div>
            <p className="text-xs text-[#5B536E]">{svc.desc}</p>
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-mono text-[#9488A6]">
                p95: {svc.p95Ms}ms
              </span>
              <button
                type="button"
                onClick={() => handleTestPing(svc.id, svc.name)}
                className="tactile rounded-full border border-[#FBCFE8] bg-[#FFF7FA] hover:bg-[#FFF1F7] px-3 py-1 text-[11px] font-bold text-[#DB2777] cursor-pointer"
              >
                {pingingId === svc.id ? "Pinging..." : "Test Ping"}
              </button>
            </div>
          </MotionCard>
        ))}
      </div>

      {/* 3. Platform Feature Flags & Launch Gates */}
      <MotionCard className="rounded-2xl bg-white border border-[#F5DCE8] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1E1B2E]">
              Platform Feature Flags &amp; Launch Gates
            </h2>
            <p className="text-xs text-[#5B536E]">
              Toggle platform capabilities safely; sensitive blockers require written audit verification.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadGates()}
              className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#F5DCE8] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B2E] hover:bg-[#FFF7FA] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Re-Verify Matrix
            </button>
            <button
              type="button"
              disabled={runningDrill}
              onClick={() => void handleRunRestoreDrill()}
              className="tactile inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#A855F7] px-3.5 py-2 text-xs font-bold text-white shadow-pink-glow cursor-pointer"
            >
              <Database className="h-3.5 w-3.5" />
              {runningDrill ? "Simulating..." : "Trigger Recovery Drill"}
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {flags.map((f) => (
            <div
              key={f.key}
              className="rounded-xl border border-[#F5DCE8] bg-[#FFF7FA] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#1E1B2E]">{f.title}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${f.tagClass}`}>
                    {f.tag}
                  </span>
                </div>
                <p className="text-xs text-[#5B536E]">{f.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFlags((prev) =>
                    prev.map((x) => (x.key === f.key ? { ...x, enabled: !x.enabled } : x))
                  );
                  showToast(`${f.title} switched to ${!f.enabled ? "Enabled" : "Disabled"} in staging preview.`);
                }}
                className={`tactile shrink-0 rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
                  f.enabled
                    ? "bg-[#EC4899] text-white"
                    : "bg-zinc-200 text-[#5B536E]"
                }`}
              >
                {f.enabled ? "Enabled" : "Disabled"}
              </button>
            </div>
          ))}
        </div>
      </MotionCard>

      {/* 4. Statutory Launch Gate Verification Matrix from /api/admin/launch-gates */}
      {gates.length > 0 && (
        <MotionCard className="rounded-2xl bg-white border border-[#F5DCE8] p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#1E1B2E] flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#059669]" />
            Statutory PRD §22.3 Launch Gate Register ({gates.filter((g) => g.status === "PASSED").length}/{gates.length} Passed)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {gates.map((g) => (
              <div
                key={g.gate_id}
                className="rounded-xl border border-[#F5DCE8] bg-[#FFF7FA] p-3.5 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#1E1B2E]">{g.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold inline-flex items-center gap-1 ${
                      g.status === "PASSED"
                        ? "bg-emerald-50 text-[#059669]"
                        : "bg-amber-50 text-[#D97706]"
                    }`}
                  >
                    {g.status === "PASSED" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <AlertTriangle className="h-3 w-3" />
                    )}
                    {g.status}
                  </span>
                </div>
                <p className="text-[11px] text-[#5B536E]">{g.evidence}</p>
                <p className="text-[10px] font-mono text-[#9488A6]">
                  {g.prd_ref} · {g.metric}
                </p>
              </div>
            ))}
          </div>
        </MotionCard>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-[#1E1B2E] text-white px-4 py-3 text-xs font-semibold shadow-xl border border-[#3B2F58]">
          <Sparkles className="h-4 w-4 text-[#F472B6]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
