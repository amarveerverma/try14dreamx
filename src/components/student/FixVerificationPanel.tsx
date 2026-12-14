"use client";

import * as React from "react";
import { launchRazorpayCheckout } from "@/lib/payments/razorpay-client";
import {
  CheckCircle2,
  Clock,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";

interface FixRequestRow {
  id: string;
  status: string;
  eligible_until: string;
  priority_expires_at: string;
  revised_artifact_url: string | null;
  revision_notes: string | null;
  weakness_checks_json: Array<{
    weakness: string;
    status: "Fixed" | "Needs More Work";
    note?: string;
  }>;
  final_recommendation: string | null;
  fallback_choice: string | null;
}

export function FixVerificationPanel({
  asyncReviewId,
  reportId,
  weaknesses,
  onBooked,
}: {
  asyncReviewId?: string;
  reportId?: string;
  weaknesses: Array<{ weakness: string; evidence_example?: string; practical_step?: string }>;
  onBooked?: () => Promise<void> | void;
}) {
  const [loading, setLoading] = React.useState(true);
  const [elig, setElig] = React.useState<{
    isEligible: boolean;
    isWithinWindow: boolean;
    hoursRemaining: number;
    priorityExpired: boolean;
    existingRequest: FixRequestRow | null;
  } | null>(null);
  const [artifactUrl, setArtifactUrl] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [errMsg, setErrMsg] = React.useState<string | null>(null);
  const [infoMsg, setInfoMsg] = React.useState<string | null>(null);

  const loadEligibility = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = asyncReviewId
        ? `asyncReviewId=${encodeURIComponent(asyncReviewId)}`
        : `reportId=${encodeURIComponent(reportId || "")}`;
      const res = await fetch(
        `/api/fix-verification/eligibility?${qs}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        setElig(json);
      }
    } finally {
      setLoading(false);
    }
  }, [asyncReviewId, reportId]);

  React.useEffect(() => {
    void loadEligibility();
  }, [loadEligibility]);

  const handleBookFixVerify = async () => {
    setErrMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const orderRes = await fetch("/api/fix-verification/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: "create_order",
          asyncReviewId,
          reportId,
          revisedArtifactUrl: artifactUrl.trim(),
          revisionNotes: notes.trim(),
        }),
      });
      const orderJson = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderJson?.error || "Could not start checkout.");

      let confirmJson: { message?: string } = {};
      if (orderJson.razorpayRequired) {
        const payResult = await launchRazorpayCheckout<{ message?: string }>({
          description: "7-Day Fix Verification (₹149 · A01–A04 Follow-Up)",
          preCreated: {
            mode: "order",
            order_id: orderJson.orderId,
            amount: Number(orderJson.amountPaise || 14900),
            currency: orderJson.currency || "INR",
            key_id: orderJson.keyId,
          },
          verifyEndpoint: "/api/fix-verification/checkout",
          verifyBody: {
            step: "confirm",
            asyncReviewId,
            reportId,
            revisedArtifactUrl: artifactUrl.trim(),
            revisionNotes: notes.trim(),
          },
        });
        if (payResult.status === "cancelled") {
          setBusy(false);
          return;
        }
        if (payResult.status === "failed") {
          throw new Error(payResult.error);
        }
        confirmJson = payResult.data;
      } else {
        const confirmRes = await fetch("/api/fix-verification/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            step: "confirm",
            asyncReviewId,
            reportId,
            revisedArtifactUrl: artifactUrl.trim(),
            revisionNotes: notes.trim(),
          }),
        });
        confirmJson = await confirmRes.json();
        if (!confirmRes.ok) {
          throw new Error((confirmJson as { error?: string })?.error || "Failed to confirm Fix Verification booking.");
        }
      }
      setInfoMsg(confirmJson.message || "Booked 7-Day Fix Verification!");
      await loadEligibility();
      if (onBooked) await onBooked();
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : "Booking cancelled or failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleFallbackChoice = async (choice: "wait" | "reassign" | "refund") => {
    if (!elig?.existingRequest?.id) return;
    setBusy(true);
    setErrMsg(null);
    try {
      const res = await fetch("/api/fix-verification/respond-fallback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixRequestId: elig.existingRequest.id, choice }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed to submit choice.");
      setInfoMsg(json.message);
      await loadEligibility();
      if (onBooked) await onBooked();
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : "Could not process fallback choice.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-4 text-xs text-[#475569] flex items-center gap-2">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6366F1]" />
        Checking 7-Day Fix Verification eligibility...
      </div>
    );
  }

  if (!elig) return null;

  const req = elig.existingRequest;

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/45 p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-[#6366F1]" />
          <span>7-Day Fix Verification (₹149 Follow-Up Check)</span>
        </div>
        {elig.isWithinWindow ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            <Clock className="h-3 w-3" />
            {elig.hoursRemaining}h left in 7-day window
          </span>
        ) : (
          <span className="rounded-full bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600">
            7-day window closed
          </span>
        )}
      </div>

      {errMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 flex items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>{errMsg}</span>
        </div>
      )}
      {infoMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800 font-semibold">
          {infoMsg}
        </div>
      )}

      {req ? (
        <div className="space-y-3 rounded-lg border border-indigo-200 bg-white p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#0F172A]">
              Status:{" "}
              <span className="uppercase font-mono text-[#6366F1]">
                {req.status.replace(/_/g, " ")}
              </span>
            </span>
          </div>

          {req.revision_notes && (
            <p className="text-[#475569]">
              <strong>Your Fix Summary:</strong> {req.revision_notes}
            </p>
          )}

          {elig.priorityExpired && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
              <p className="font-semibold text-amber-950">
                Original mentor has not claimed within 24 hours. Choose how to proceed:
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleFallbackChoice("wait")}
                  className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 font-semibold text-zinc-800 cursor-pointer"
                >
                  Wait +24h
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleFallbackChoice("reassign")}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#6366F1] px-3 py-1.5 font-semibold text-white cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" /> Reassign Verified Peer
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleFallbackChoice("refund")}
                  className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 cursor-pointer"
                >
                  Full ₹149 Refund
                </button>
              </div>
            </div>
          )}

          {/* Side-by-side Original vs Verified Comparison */}
          {req.status === "submitted" && Array.isArray(req.weakness_checks_json) && (
            <div className="space-y-2 pt-2 border-t border-zinc-200">
              <p className="font-bold text-[#0F172A]">
                Side-by-Side Original vs Revised Verification:
              </p>
              {req.weakness_checks_json.map((chk, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-zinc-200 bg-[#F9F9FB] p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-zinc-900">
                      Original #{idx + 1}: {chk.weakness}
                    </div>
                    {chk.note && <p className="text-zinc-600 mt-0.5">{chk.note}</p>}
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      chk.status === "Fixed"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {chk.status}
                  </span>
                </div>
              ))}
              {req.final_recommendation && (
                <p className="text-emerald-950 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                  <strong>Final Recommendation:</strong> {req.final_recommendation}
                </p>
              )}
            </div>
          )}
        </div>
      ) : elig.isEligible ? (
        <div className="space-y-2.5">
          <p className="text-[#475569]">
            Fixed the {weaknesses.length || "key"} issues flagged above? Submit your revised link or
            summary for <strong>₹149</strong>—your original mentor gets 24h priority to verify every
            item (Wait, Reassign, or Full Refund if unclaimed).
          </p>
          <input
            type="url"
            value={artifactUrl}
            onChange={(e) => setArtifactUrl(e.target.value)}
            placeholder="Revised resume/Drive/GitHub link (optional if on profile)"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs"
          />
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Briefly list what you updated for each weakness..."
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBookFixVerify()}
            className="tactile inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-bold text-white hover:bg-[#4F46E5] disabled:opacity-50 cursor-pointer"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            <span>Book 7-Day Fix Verification (₹149)</span>
          </button>
        </div>
      ) : (
        <p className="text-[#475569]">
          7-Day Fix Verification is available within 7 days of report delivery.
        </p>
      )}
    </div>
  );
}
