"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";

interface MentorFixReq {
  id: string;
  original_report_id: string | null;
  original_async_review_id?: string | null;
  student_id: string;
  status: string;
  revised_artifact_url: string | null;
  revision_notes: string | null;
  priority_expires_at: string;
  weakness_checks_json: unknown;
}

export function FixVerificationQueuePanel({
  mentorId,
  onCompleted,
}: {
  mentorId: string;
  onCompleted?: () => Promise<void> | void;
}) {
  const supabase = React.useMemo(() => createClient(), []);
  const [items, setItems] = React.useState<MentorFixReq[]>([]);
  const [weaknessMap, setWeaknessMap] = React.useState<
    Record<string, Array<{ weakness: string; status: "Fixed" | "Needs More Work"; note: string }>>
  >({});
  const [recs, setRecs] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const loadQueue = React.useCallback(async () => {
    const { data } = await supabase
      .from("fix_verification_requests" as never)
      .select("*")
      .in("status", ["awaiting_original_mentor", "open_fallback_pool", "claimed"])
      .order("created_at", { ascending: false });

    const list = (data || []) as MentorFixReq[];
    setItems(list);

    for (const row of list) {
      if (weaknessMap[row.id]) continue;
      let baseList: string[] = [];

      if (row.original_async_review_id) {
        const { data: asyncRow } = await supabase
          .from("async_reviews" as never)
          .select("mentor_teardown_json")
          .eq("id", row.original_async_review_id)
          .maybeSingle();
        const arExt = (asyncRow || {}) as {
          mentor_teardown_json?: { top3Fixes?: string[] };
        };
        if (Array.isArray(arExt.mentor_teardown_json?.top3Fixes)) {
          baseList = arExt.mentor_teardown_json.top3Fixes.filter(Boolean);
        }
      } else if (row.original_report_id) {
        const { data: rpt } = await supabase
          .from("session_reports")
          .select("*")
          .eq("id", row.original_report_id)
          .maybeSingle();
        const ext = (rpt || {}) as Record<string, unknown>;
        baseList =
          Array.isArray(ext.weaknesses_json) && ext.weaknesses_json.length > 0
            ? (ext.weaknesses_json as Array<{ weakness: string }>).map((w) => w.weakness)
            : Array.isArray(rpt?.growth_areas) && rpt.growth_areas.length > 0
            ? rpt.growth_areas
            : [];
      }

      if (baseList.length === 0) {
        baseList = ["Overall Async Roast Revision Quality"];
      }

      setWeaknessMap((prev) => ({
        ...prev,
        [row.id]: baseList.slice(0, 3).map((w) => ({
          weakness: w,
          status: "Fixed",
          note: "",
        })),
      }));
    }
  }, [supabase, weaknessMap]);

  React.useEffect(() => {
    if (mentorId) void loadQueue();
  }, [mentorId, loadQueue]);

  return (
    <div className="rounded-2xl border border-[#E7E7EB] bg-white p-5 space-y-3.5 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#18181B] flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#6B38D4]" />
            <span>7-Day Fix Verification Queue (V01 · A01–A04 Only)</span>
          </h3>
          <p className="text-[11px] font-mono text-[#16834A] font-semibold mt-0.5">
            ₹119.20 Net (80% of ₹149) · 24h Original-Mentor Priority
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E7E7EB] bg-[#F7F7F8] px-3.5 py-3 text-[#73737C]">
          No pending 7-Day Fix Verification requests right now. When an A01–A04 Async Roast student submits revised fixes within 7 days, you get a 24h priority window here.
        </div>
      ) : (
        <div className="space-y-3">
        {items.map((item) => {
          const checks = weaknessMap[item.id] || [];
          const isClaimed = item.status === "claimed";
          return (
            <div
              key={item.id}
              className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-[#3828B5]">
                  FIX-{item.id.slice(0, 6).toUpperCase()} · {item.status.replace(/_/g, " ")}
                </span>
                {!isClaimed && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={async () => {
                      setBusyId(item.id);
                      try {
                        await fetch("/api/fix-verification/claim", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ fixRequestId: item.id }),
                        });
                        await loadQueue();
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="tactile rounded-xl bg-[#5145CD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3828B5] cursor-pointer"
                  >
                    {busyId === item.id ? "Claiming..." : "Claim Verification"}
                  </button>
                )}
              </div>

              {/* Original vs Revised Side-by-Side Comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="rounded-lg border border-[#E7E7EB] bg-white p-2.5 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
                    Original Weakness
                  </div>
                  <p className="text-[11px] text-[#18181B]">
                    {checks[0]?.weakness || "Prior deliverable improvement scope"}
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#16834A]">
                    Revised Submission
                  </div>
                  <p className="text-[11px] text-[#18181B]">
                    {item.revision_notes || "Candidate uploaded revised deliverable"}
                  </p>
                </div>
              </div>

              {item.revised_artifact_url && (
                <a
                  href={item.revised_artifact_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold text-[#5145CD] hover:underline"
                >
                  Open Revised Artifact Link →
                </a>
              )}

              {isClaimed && (
                <div className="space-y-2 pt-2 border-t border-[#E7E7EB]">
                  {checks.map((chk, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-[#E7E7EB] bg-white p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#18181B]">
                          #{idx + 1}: {chk.weakness}
                        </span>
                        <select
                          value={chk.status}
                          onChange={(e) =>
                            setWeaknessMap((prev) => ({
                              ...prev,
                              [item.id]: prev[item.id].map((x, i) =>
                                i === idx
                                  ? {
                                      ...x,
                                      status: e.target.value as "Fixed" | "Needs More Work",
                                    }
                                  : x
                              ),
                            }))
                          }
                          className="rounded-lg border border-[#E7E7EB] bg-[#F7F7F8] px-2 py-1 text-xs font-bold"
                        >
                          <option value="Fixed">Fixed</option>
                          <option value="Needs More Work">Needs More Work</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        value={chk.note}
                        onChange={(e) =>
                          setWeaknessMap((prev) => ({
                            ...prev,
                            [item.id]: prev[item.id].map((x, i) =>
                              i === idx ? { ...x, note: e.target.value } : x
                            ),
                          }))
                        }
                        placeholder="Quick comparison note..."
                        className="w-full rounded-lg border border-[#E7E7EB] bg-[#F7F7F8] px-2.5 py-1 text-xs"
                      />
                    </div>
                  ))}

                  <textarea
                    rows={2}
                    value={recs[item.id] || ""}
                    onChange={(e) =>
                      setRecs((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Final recommendation (10+ chars)..."
                    className="w-full rounded-xl border border-[#E7E7EB] bg-white px-3 py-1.5 text-xs"
                  />

                  <button
                    type="button"
                    disabled={busyId === item.id || (recs[item.id] || "").trim().length < 10}
                    onClick={async () => {
                      setBusyId(item.id);
                      try {
                        const res = await fetch("/api/fix-verification/submit", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            fixRequestId: item.id,
                            weaknessChecks: checks,
                            finalRecommendation: (recs[item.id] || "").trim(),
                          }),
                        });
                        if (res.ok) {
                          await loadQueue();
                          if (onCompleted) await onCompleted();
                        }
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="tactile w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3828B5] disabled:opacity-50 cursor-pointer"
                  >
                    {busyId === item.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Submit Verification &amp; Release ₹119.20
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}
