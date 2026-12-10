"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";

interface MentorFixReq {
  id: string;
  original_report_id: string;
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
      const { data: rpt } = await supabase
        .from("session_reports")
        .select("*")
        .eq("id", row.original_report_id)
        .maybeSingle();
      const ext = (rpt || {}) as Record<string, unknown>;
      const baseList = Array.isArray(ext.weaknesses_json) && ext.weaknesses_json.length > 0
        ? (ext.weaknesses_json as Array<{ weakness: string }>).map((w) => w.weakness)
        : Array.isArray(rpt?.growth_areas) && rpt.growth_areas.length > 0
        ? rpt.growth_areas
        : ["Overall Artifact Revision Quality"];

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

  if (items.length === 0) return null;

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5 space-y-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="font-bold text-[#171717] flex items-center gap-2 text-sm">
          <ShieldCheck className="h-4 w-4 text-[#5145cd]" />
          <span>7-Day Fix Verification Queue ({items.length}) — ₹119.20 Net (80%) Each</span>
        </div>
      </div>

      <div className="space-y-3">
        {items.map((item) => {
          const checks = weaknessMap[item.id] || [];
          const isClaimed = item.status === "claimed";
          return (
            <div
              key={item.id}
              className="rounded-xl border border-[#e7e7eb] bg-white p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-bold text-[#5145cd]">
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
                    className="rounded-lg bg-[#5145cd] px-3.5 py-1.5 font-semibold text-white hover:bg-[#4035b3] cursor-pointer"
                  >
                    {busyId === item.id ? "Claiming..." : "Claim Verification Request"}
                  </button>
                )}
              </div>

              {item.revision_notes && (
                <p className="text-zinc-700">
                  <strong>Student Revision Notes:</strong> {item.revision_notes}
                </p>
              )}
              {item.revised_artifact_url && (
                <a
                  href={item.revised_artifact_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold text-[#5145cd] hover:underline"
                >
                  Open Revised Artifact Link →
                </a>
              )}

              {isClaimed && (
                <div className="space-y-2.5 pt-2 border-t border-zinc-200">
                  {checks.map((chk, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-zinc-200 bg-[#fafafc] p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-900">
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
                          className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs font-bold"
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
                        className="w-full rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs"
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
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs"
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
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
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
    </div>
  );
}
