"use client";

import React from "react";
import { Gift, Lock, TrendingUp, Users, Wallet } from "lucide-react";
import { BadgeProgressGrid, type BadgeItem } from "@/components/referrals/BadgeProgressGrid";
import { SpotifyPosterStudio } from "@/components/referrals/SpotifyPosterStudio";
import { StatusBadge } from "../StatusBadge";
import { formatINR } from "../types";
import { MotionCard } from "@/components/ui/motion";

interface ReferralRewardRow {
  id: string;
  commission_kind: string;
  amount_paise: number;
  status: string;
  created_at: string;
  unlocked_at: string | null;
}

interface MentorReferralPayload {
  eligibleForReferralLink: boolean;
  lockReason: string | null;
  referralCode: string | null;
  shareUrl: string | null;
  posterBaseUrl: string | null;
  totalXp: number;
  stats: {
    clicksCount: number;
    signupsCount: number;
    pendingCount: number;
    qualifiedCount: number;
    pendingAmountPaise: number;
    unlockedAmountPaise: number;
  };
  badges: BadgeItem[];
  rewards: ReferralRewardRow[];
}

interface ReferralsBadgesViewProps {
  onToast?: (msg: string, tone?: "success" | "info" | "warning" | "danger") => void;
  onNavigate?: (tab: string) => void;
}

export function ReferralsBadgesView({ onToast, onNavigate }: ReferralsBadgesViewProps) {
  const [data, setData] = React.useState<MentorReferralPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/referrals/me", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Unable to load referral & badge studio.");
      } else {
        setData(json);
      }
    } catch {
      setError("Network error loading referrals.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500">
        Loading your Milestone Badges, Spotify Posters &amp; Commission Ledger...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-800 space-y-2">
        <p className="font-bold">{error || "Could not load referral dashboard."}</p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="rounded-lg bg-rose-600 px-3 py-1.5 text-white font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <MotionCard disableSpotlight className="rounded-2xl border border-[#E7E7EB] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label="+5% Direct Bonus (85% Total)" tone="success" />
              <StatusBadge label="+2.5% Cross-Mentor Finder Fee" tone="primary" />
            </div>
            <h2 className="mt-2 text-lg sm:text-xl font-bold text-[#18181B]">
              Mentor Referrals, XP Badges &amp; Shareable Spotify Posters
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#73737C] max-w-3xl">
              Share your verified milestone posters on LinkedIn, Instagram, or WhatsApp. You keep{" "}
              <strong>85%</strong> (80% base + 5% acquisition commission) when referred users book
              you directly, or <strong>2.5%</strong> when they book another mentor on DreamX. All unlocked
              commissions settle to your bank via{" "}
              <button
                type="button"
                onClick={() => onNavigate?.("earnings")}
                className="underline font-semibold text-[#5145CD] hover:text-[#3828B5] cursor-pointer"
              >
                Earnings &amp; Escrow
              </button>
              .
            </p>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4">
            <span className="text-[11px] font-semibold text-[#73737C] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#5145CD]" /> Link Clicks / Signups
            </span>
            <p className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#18181B]">
              {data.stats.clicksCount} <span className="text-xs font-medium text-[#73737C]">/ {data.stats.signupsCount} joined</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4">
            <span className="text-[11px] font-semibold text-[#73737C] flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#16834A]" /> Qualified Referrals
            </span>
            <p className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#18181B]">
              {data.stats.qualifiedCount} <span className="text-xs font-medium text-[#73737C]">({data.stats.pendingCount} pending)</span>
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
            <span className="text-[11px] font-semibold text-[#A7670B] flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5 text-[#A7670B]" /> Pending Completion
            </span>
            <p className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#A7670B]">
              {formatINR(data.stats.pendingAmountPaise)}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
            <span className="text-[11px] font-semibold text-[#16834A] flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-[#16834A]" /> Unlocked Commission
            </span>
            <p className="mt-1.5 font-mono tabular-nums text-xl font-bold text-[#16834A]">
              {formatINR(data.stats.unlockedAmountPaise)}
            </p>
          </div>
        </div>
      </MotionCard>

      {/* Verified Mentor Gate OR Spotify Poster Studio */}
      {!data.eligibleForReferralLink || !data.referralCode || !data.shareUrl || !data.posterBaseUrl ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 flex items-start gap-3 text-xs text-amber-950">
          <Lock className="w-5 h-5 text-[#A7670B] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Referral Link &amp; Poster Studio Locked Until Verified</p>
            <p>
              {data.lockReason ||
                "Only approved, active verified mentors (including Level-2 Advanced mentors) can generate referral links and earn cash commissions."}
            </p>
          </div>
        </div>
      ) : (
        <SpotifyPosterStudio
          code={data.referralCode}
          shareUrl={data.shareUrl}
          posterBaseUrl={data.posterBaseUrl}
          role="mentor"
          badges={data.badges}
          onToast={(msg) => onToast?.(msg, "success")}
        />
      )}

      {/* Achievement Badges & XP Grid */}
      <BadgeProgressGrid totalXp={data.totalXp} badges={data.badges} roleLabel="Mentor" />

      {/* Commission History Table */}
      <MotionCard disableSpotlight className="rounded-2xl border border-[#E7E7EB] bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#18181B]">
            Referral Commission History
          </h3>
          <span className="text-[11px] text-[#73737C]">
            Unlocks automatically when the referred session completes
          </span>
        </div>

        {data.rewards.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E7E7EB] bg-[#F7F7F8] p-6 text-center text-xs text-[#73737C]">
            Share your Spotify-style milestone poster above to earn your first +5% / +2.5% referral commission!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E7E7EB] text-[11px] font-semibold uppercase text-[#73737C]">
                  <th className="py-2 pr-4">Commission Tier</th>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Commission Bonus</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E7EB]">
                {data.rewards.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-4 font-semibold text-[#18181B]">
                      {r.commission_kind === "mentor_direct_5pct"
                        ? "Direct Acquisition (+5% Bonus)"
                        : "Cross-Mentor Finder (+2.5%)"}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#73737C]">
                      {new Date(r.created_at).toLocaleDateString("en-IN")}
                    </td>
                    <td className="py-2.5 pr-4 font-mono font-bold text-[#16834A] tabular-nums">
                      +{formatINR(r.amount_paise)}
                    </td>
                    <td className="py-2.5">
                      <StatusBadge
                        label={
                          r.status === "unlocked"
                            ? "Unlocked for Bank Payout"
                            : r.status === "paid_out"
                            ? "Paid to Bank"
                            : r.status === "voided_refund"
                            ? "Voided (Cancelled)"
                            : "Pending Session Completion"
                        }
                        tone={
                          r.status === "unlocked" || r.status === "paid_out"
                            ? "success"
                            : r.status === "voided_refund"
                            ? "danger"
                            : "warning"
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </MotionCard>
    </div>
  );
}
