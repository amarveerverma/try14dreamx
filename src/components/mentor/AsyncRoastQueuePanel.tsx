"use client";

import * as React from "react";
import { Sparkles, CheckCircle2, Video, Loader2, ExternalLink, Play } from "lucide-react";
import { getServiceById } from "./types";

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

  return (
    <div className="rounded-2xl border border-[#E7E7EB] bg-white p-5 space-y-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-bold text-[#18181B] flex items-center gap-2 text-sm">
          <Sparkles className="h-4 w-4 text-[#5145CD]" />
          <span>Async Roast &amp; Fix Queue ({reviews.length}) — Slot-Free 48h Teardowns</span>
        </div>
        <span className="text-[11px] font-medium text-[#73737C]">
          A01–A04 · No live calendar slot required
        </span>
      </div>

      {errMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[#BA1A1A]">
          {errMsg}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-3 text-[#73737C]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#5145CD]" />
          <span>Loading Async Roast &amp; Fix queue...</span>
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E7E7EB] bg-[#F7F7F8] px-4 py-3 text-[#73737C]">
          No pending A01–A04 Async Roast &amp; Fix submissions right now. Claimable Resume, LinkedIn, Portfolio &amp; Full Profile teardowns (₹159.20–₹319.20 Net) appear here automatically whenever students submit.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {reviews.map((r) => {
          const svcDef = getServiceById(r.service_code);
          const grossInr = svcDef.listPricePaise ? Math.round(svcDef.listPricePaise / 100) : null;
          const netInr = svcDef.listPricePaise
            ? Math.round((svcDef.listPricePaise * 0.8) / 100)
            : null;

          return (
            <div
              key={r.id}
              className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4 space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-sm text-[#18181B]">
                    {r.service_code} · {svcDef.name || "Async Roast & Fix"}
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#16834A]">
                    48h SLA
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                  {grossInr !== null && netInr !== null && (
                    <span className="font-semibold text-[#16834A]">
                      Gross ₹{grossInr} · Net (80%): ₹{netInr}
                    </span>
                  )}
                  {r.is_anonymous_mode && (
                    <span className="rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2 py-0.5 text-[10px] font-bold text-[#3828B5]">
                      {r.candidate_alias || "Anonymous Mode"}
                    </span>
                  )}
                </div>

                {r.student_note && (
                  <p className="text-[#73737C] text-[11px] line-clamp-2 leading-relaxed">
                    {r.student_note}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {Array.isArray(r.artifact_urls) &&
                    r.artifact_urls.map((u, i) => (
                      <a
                        key={i}
                        href={u}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E7E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3828B5] hover:border-[#C7D2FE]"
                      >
                        Artifact #{i + 1} <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  {r.student_video_link && (
                    <a
                      href={r.student_video_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 py-1 text-[11px] font-semibold text-[#6B38D4] hover:underline"
                    >
                      <Video className="h-3 w-3" /> Context Video
                    </a>
                  )}
                </div>
              </div>

              {r.status === "queued" && (
                <div className="pt-1">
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
                        setErrMsg(
                          e instanceof Error ? e.message : "Could not claim async review."
                        );
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-[#3828B5] hover:bg-[#E0E7FF] cursor-pointer"
                  >
                    <Play className="h-3 w-3" />
                    <span>{busyId === r.id ? "Claiming..." : "Claim & Start Teardown"}</span>
                  </button>
                </div>
              )}

              {r.status === "claimed" && (
                <div className="space-y-2 pt-2.5 border-t border-[#E7E7EB]">
                  <textarea
                    rows={2}
                    value={summaryMap[r.id] || ""}
                    onChange={(e) => setSummaryMap((p) => ({ ...p, [r.id]: e.target.value }))}
                    placeholder="Compulsory teardown verdict & summary (15+ chars)..."
                    className="w-full rounded-xl border border-[#E7E7EB] bg-white px-3 py-1.5 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={fixesMap[r.id] || ""}
                    onChange={(e) => setFixesMap((p) => ({ ...p, [r.id]: e.target.value }))}
                    placeholder="Top-3 fixes (one per line)..."
                    className="w-full rounded-xl border border-[#E7E7EB] bg-white px-3 py-1.5 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={findingsMap[r.id] || ""}
                    onChange={(e) => setFindingsMap((p) => ({ ...p, [r.id]: e.target.value }))}
                    placeholder="Line-by-line notes..."
                    className="w-full rounded-xl border border-[#E7E7EB] bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="url"
                    value={videoMap[r.id] || ""}
                    onChange={(e) => setVideoMap((p) => ({ ...p, [r.id]: e.target.value }))}
                    placeholder="Optional <=5m Loom / Unlisted YouTube / Google Drive teardown link"
                    className="w-full rounded-xl border border-[#E7E7EB] bg-white px-3 py-1.5 text-xs"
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
                        setErrMsg(
                          e instanceof Error ? e.message : "Could not submit teardown."
                        );
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="tactile inline-flex items-center gap-1.5 rounded-xl bg-[#16834A] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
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
          );
        })}
      </div>
      )}
    </div>
  );
}
