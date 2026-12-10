"use client";

import * as React from "react";
import {
  ShieldAlert,
  Brain,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Users,
} from "lucide-react";
import { MotionCard, MotionTabs } from "@/components/ui/motion";

interface ModerationAlertRow {
  id: string;
  booking_id: string | null;
  mentor_id: string | null;
  alert_kind: string;
  severity: string;
  summary: string;
  evidence_snippet: string | null;
  status: string;
  human_rationale: string | null;
  created_at: string;
}

interface MentorInsightRow {
  id: string;
  mentor_id: string;
  risk_level: string;
  summary: string;
  patterns_json: string[];
  coaching_actions_json: string[];
  status: string;
  admin_rationale: string | null;
  created_at: string;
}

interface MentorSummary {
  id: string;
  full_name: string;
  email: string | null;
  headline: string | null;
  verification_status: string;
  rating: number | null;
  reviews_count: number | null;
}

export function AdminTrustAiClient() {
  const [tab, setTab] = React.useState<"alerts" | "analyst">("alerts");
  const [loading, setLoading] = React.useState(true);
  const [alerts, setAlerts] = React.useState<ModerationAlertRow[]>([]);
  const [insights, setInsights] = React.useState<MentorInsightRow[]>([]);
  const [mentors, setMentors] = React.useState<MentorSummary[]>([]);
  const [profilesMap, setProfilesMap] = React.useState<
    Record<string, { full_name: string | null; email: string | null }>
  >({});
  const [selectedMentorId, setSelectedMentorId] = React.useState<string>("");
  const [generatingInsight, setGeneratingInsight] = React.useState(false);
  const [rationaleMap, setRationaleMap] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<{ text: string; tone: "ok" | "err" } | null>(null);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/mentor-analyst", { cache: "no-store" });
      const json = await res.json();
      if (res.ok) {
        setAlerts(json.alerts || []);
        setInsights(json.insights || []);
        setMentors(json.mentors || []);
        setProfilesMap(json.profilesMap || {});
        if (!selectedMentorId && json.mentors?.[0]?.id) {
          setSelectedMentorId(json.mentors[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedMentorId]);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const generateInsight = async () => {
    if (!selectedMentorId) return;
    setGeneratingInsight(true);
    setToast(null);
    try {
      const res = await fetch("/api/ai/mentor-analyst", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mentorId: selectedMentorId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({ text: json.error || "Failed to generate insight.", tone: "err" });
        return;
      }
      setToast({
        text: `AI Mentor Performance insight generated via ${json.modelUsed}. Human admin review required.`,
        tone: "ok",
      });
      await loadAll();
    } finally {
      setGeneratingInsight(false);
    }
  };

  const reviewItem = async (
    targetType: "alert" | "insight",
    id: string,
    status: string
  ) => {
    const rationale = (rationaleMap[id] || "").trim();
    if (rationale.length < 8) {
      setToast({
        text: "Enter at least 8 characters of written admin rationale before saving decision.",
        tone: "err",
      });
      return;
    }
    setBusyId(id);
    setToast(null);
    try {
      const res = await fetch("/api/ai/mentor-analyst", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, id, status, rationale }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({ text: json.error || "Failed to record review.", tone: "err" });
        return;
      }
      setToast({ text: "Human admin decision & rationale logged cleanly.", tone: "ok" });
      await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-[#4F46E5]">
            <ShieldAlert className="h-3.5 w-3.5" />
            15 AI Governance Rules · Advisory Only
          </span>
          <h1 className="text-2xl font-extrabold text-zinc-900 mt-1.5">
            AI Trust Monitor &amp; Mentor Performance Analyst
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600">
            Review communication safety alerts and coaching insights. AI never auto-suspends or auto-penalizes mentors — written human admin rationale is mandatory.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Desk
        </button>
      </div>

      {toast && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            toast.tone === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {toast.text}
        </div>
      )}

      <MotionTabs
        layoutId="admin-trust-ai-tabs"
        items={[
          { id: "alerts", label: `Communication & SLA Alerts (${alerts.length})` },
          { id: "analyst", label: `AI Mentor Performance Analyst (${insights.length})` },
        ]}
        value={tab}
        onChange={(id) => setTab(id as "alerts" | "analyst")}
      />

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-500 gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-[#6366F1]" />
          Loading governance telemetry...
        </div>
      ) : tab === "alerts" ? (
        <div className="space-y-3">
          {alerts.length === 0 ? (
            <MotionCard className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500">
              No open or historical AI communication moderation alerts yet.
            </MotionCard>
          ) : (
            alerts.map((a) => (
              <MotionCard
                key={a.id}
                className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        a.severity === "high"
                          ? "bg-rose-100 text-rose-800"
                          : a.severity === "medium"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-zinc-100 text-zinc-700"
                      }`}
                    >
                      {a.severity} · {a.alert_kind.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs font-bold text-zinc-900">
                      Mentor: {a.mentor_id ? profilesMap[a.mentor_id]?.full_name || a.mentor_id.slice(0, 8) : "N/A"}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-zinc-500 capitalize">
                    Status: {a.status.replace(/_/g, " ")}
                  </span>
                </div>

                <p className="text-xs sm:text-sm font-semibold text-zinc-900">{a.summary}</p>
                {a.evidence_snippet && (
                  <p className="rounded-lg bg-zinc-50 border border-zinc-200 px-3 py-2 text-[11px] font-mono text-zinc-700">
                    {a.evidence_snippet}
                  </p>
                )}

                {a.status === "open" ? (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={rationaleMap[a.id] || ""}
                      onChange={(e) =>
                        setRationaleMap((prev) => ({ ...prev, [a.id]: e.target.value }))
                      }
                      placeholder="Mandatory written admin rationale (min 8 chars)..."
                      className="flex-1 rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyId === a.id}
                      onClick={() => void reviewItem("alert", a.id, "acknowledged")}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#6366F1] px-3 py-2 text-xs font-bold text-white hover:bg-[#4F46E5]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Acknowledge
                    </button>
                    <button
                      type="button"
                      disabled={busyId === a.id}
                      onClick={() => void reviewItem("alert", a.id, "dismissed")}
                      className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Dismiss False Positive
                    </button>
                  </div>
                ) : (
                  a.human_rationale && (
                    <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                      <strong>Admin Rationale:</strong> {a.human_rationale}
                    </p>
                  )
                )}
              </MotionCard>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <MotionCard className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              <label className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#6366F1]" />
                Select Mentor for AI Coaching &amp; SLA Pattern Audit
              </label>
              <select
                value={selectedMentorId}
                onChange={(e) => setSelectedMentorId(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-900"
              >
                {mentors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.verification_status} · ★ {m.rating ?? "New"} / {m.reviews_count ?? 0} reviews)
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={!selectedMentorId || generatingInsight}
              onClick={() => void generateInsight()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#6366F1] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#4F46E5] disabled:opacity-60"
            >
              {generatingInsight ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Brain className="h-3.5 w-3.5" />
              )}
              Run AI Mentor Analyst
            </button>
          </MotionCard>

          <div className="space-y-3">
            {insights.map((ins) => (
              <MotionCard
                key={ins.id}
                className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        ins.risk_level === "coaching_recommended"
                          ? "bg-amber-100 text-amber-800"
                          : ins.risk_level === "watch"
                          ? "bg-indigo-100 text-indigo-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {ins.risk_level.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs font-bold text-zinc-900">
                      Mentor: {profilesMap[ins.mentor_id]?.full_name || ins.mentor_id.slice(0, 8)}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-zinc-500 capitalize">
                    {ins.status.replace(/_/g, " ")}
                  </span>
                </div>

                <p className="text-xs sm:text-sm font-semibold text-zinc-900">{ins.summary}</p>

                {Array.isArray(ins.coaching_actions_json) && ins.coaching_actions_json.length > 0 && (
                  <ul className="space-y-1 text-xs text-zinc-700 list-disc pl-4">
                    {ins.coaching_actions_json.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                )}

                {ins.status === "pending_review" ? (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={rationaleMap[ins.id] || ""}
                      onChange={(e) =>
                        setRationaleMap((prev) => ({ ...prev, [ins.id]: e.target.value }))
                      }
                      placeholder="Mandatory human admin confirmation rationale (min 8 chars)..."
                      className="flex-1 rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyId === ins.id}
                      onClick={() => void reviewItem("insight", ins.id, "confirmed_coaching")}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Coaching
                    </button>
                    <button
                      type="button"
                      disabled={busyId === ins.id}
                      onClick={() => void reviewItem("insight", ins.id, "dismissed")}
                      className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
                    >
                      Dismiss
                    </button>
                  </div>
                ) : (
                  ins.admin_rationale && (
                    <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                      <strong>Confirmed Admin Rationale:</strong> {ins.admin_rationale}
                    </p>
                  )
                )}
              </MotionCard>
            ))}

            {insights.length === 0 && (
              <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500 flex flex-col items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-zinc-400" />
                Select a mentor above and click &ldquo;Run AI Mentor Analyst&rdquo; to inspect quality patterns.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
