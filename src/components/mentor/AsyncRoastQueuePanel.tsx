"use client";

import * as React from "react";
import { Sparkles, CheckCircle2, Video, Loader2, ExternalLink } from "lucide-react";

interface AsyncReviewRow {
  id: string;
  booking_id: string;
  service_code: string;
  artifact_urls: string[];
  student_note: string | null;
  student_video_link: string | null;
  status: "queued" | "claimed" | "submitted" | "cancelled";
  sla_deadline_at: string;
  is_anonymous_mode?: boolean;
  candidate_alias?: string | null;
}

export function AsyncRoastQueuePanel({
  onSubmitted,
}: {
  onSubmitted?: () => Promise<void> | void;
}) {
  const [reviews, setReviews] = React.useState<AsyncReviewRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [summaryMap, setSummaryMap] = React.useState<Record<string, string>>({});
  const [fixesMap, setFixesMap] = React.useState<Record<string, string>>({});
  const [findingsMap, setFindingsMap] = React.useState<Record<string, string>>({});
  const [videoMap, setVideoMap] = React.useState<Record<string, string>>({});
  const [errMsg, setErrMsg] = React.useState<string | null>(null);

  const loadQueue = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/async-reviews/queue", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && Array.isArray(json.reviews)) {
        setReviews(json.reviews.filter((r: AsyncReviewRow) => r.status !== "submitted"));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  if (loading || reviews.length === 0) return null;

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5 space-y-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="font-bold text-[#171717] flex items-center gap-2 text-sm">
          <Sparkles className="h-4 w-4 text-[#5145cd]" />
          <span>Async Roast &amp; Fix Queue ({reviews.length}) — Slot-Free 48h Teardowns</span>
        </div>
      </div>

      {errMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
          {errMsg}
        </div>
      )}

      <div className="space-y-3">
        {reviews.map((r) => (
          <div
            key={r.id}
            className="rounded-xl border border-[#e7e7eb] bg-white p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-[#5145cd]">{r.service_code}</span>
                {r.is_anonymous_mode && (
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-[#4F46E5]">
                    {r.candidate_alias || "Anonymous Mode"}
                  </span>
                )}
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-zinc-700">
                  {r.status}
                </span>
              </div>
              {r.status === "queued" && (
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={async () => {
                    setBusyId(r.id);
                    setErrMsg(null);
                    try {
                      const res = await fetch("/api/async-reviews/claim", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ asyncReviewId: r.id }),
                      });
                      const json = await res.json();
                      if (!res.ok) throw new Error(json?.error || "Claim failed.");
                      await loadQueue();
                    } catch (e: unknown) {
                      setErrMsg(e instanceof Error ? e.message : "Could not claim async review.");
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="rounded-lg bg-[#5145cd] px-3.5 py-1.5 font-semibold text-white hover:bg-[#4035b3] cursor-pointer"
                >
                  {busyId === r.id ? "Claiming..." : "Claim Roast & Fix"}
                </button>
              )}
            </div>

            {r.student_note && (
              <p className="text-zinc-700">
                <strong>Candidate Goal:</strong> {r.student_note}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {Array.isArray(r.artifact_urls) &&
                r.artifact_urls.map((u, i) => (
                  <a
                    key={i}
                    href={u}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-semibold text-[#5145cd] hover:underline"
                  >
                    Artifact #{i + 1} <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              {r.student_video_link && (
                <a
                  href={r.student_video_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 font-semibold text-violet-900 hover:underline"
                >
                  <Video className="h-3 w-3" /> Student Context Video
                </a>
              )}
            </div>

            {r.status === "claimed" && (
              <div className="space-y-2.5 pt-2 border-t border-zinc-200">
                <textarea
                  rows={2}
                  value={summaryMap[r.id] || ""}
                  onChange={(e) => setSummaryMap((p) => ({ ...p, [r.id]: e.target.value }))}
                  placeholder="Compulsory teardown verdict & summary (15+ chars)..."
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs"
                />
                <textarea
                  rows={2}
                  value={fixesMap[r.id] || ""}
                  onChange={(e) => setFixesMap((p) => ({ ...p, [r.id]: e.target.value }))}
                  placeholder="Top-3 fixes (one per line)..."
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs"
                />
                <textarea
                  rows={2}
                  value={findingsMap[r.id] || ""}
                  onChange={(e) => setFindingsMap((p) => ({ ...p, [r.id]: e.target.value }))}
                  placeholder="Line-by-line notes..."
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs"
                />
                <input
                  type="url"
                  value={videoMap[r.id] || ""}
                  onChange={(e) => setVideoMap((p) => ({ ...p, [r.id]: e.target.value }))}
                  placeholder="Optional <=5m Loom / Unlisted YouTube / Google Drive teardown link"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={async () => {
                    setBusyId(r.id);
                    setErrMsg(null);
                    try {
                      const top3 = (fixesMap[r.id] || "")
                        .split("\n")
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .slice(0, 3);
                      const res = await fetch("/api/async-reviews/submit", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          asyncReviewId: r.id,
                          verdictSummary: (summaryMap[r.id] || "").trim(),
                          top3Fixes: top3,
                          lineByLineFindings: (findingsMap[r.id] || "").trim(),
                          mentorVideoLink: (videoMap[r.id] || "").trim() || null,
                        }),
                      });
                      const json = await res.json();
                      if (!res.ok) throw new Error(json?.error || "Submit failed.");
                      await loadQueue();
                      if (onSubmitted) await onSubmitted();
                    } catch (e: unknown) {
                      setErrMsg(e instanceof Error ? e.message : "Could not submit teardown.");
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  {busyId === r.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Submit Roast &amp; Unlock 80% Escrow
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
