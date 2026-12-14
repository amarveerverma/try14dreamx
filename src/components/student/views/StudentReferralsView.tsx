"use client";

import * as React from "react";
import confetti from "canvas-confetti";
import { motion, AnimatePresence } from "framer-motion";
import {
  Gift,
  Wallet,
  Sparkles,
  Clock,
  CheckCircle2,
  Users,
  Award,
  ArrowRight,
  AlertCircle,
  Loader2,
  Ticket,
} from "lucide-react";
import { REFERRAL_CONFIG } from "@/config/referrals";
import { BadgeProgressGrid, type BadgeItem } from "@/components/referrals/BadgeProgressGrid";
import { SpotifyPosterStudio } from "@/components/referrals/SpotifyPosterStudio";
import { MotionCard, AnimatedNumber } from "@/components/ui/motion";
import { formatPaise } from "../types";

export interface StudentRewardRow {
  id: string;
  commission_kind: string;
  reward_type: string;
  amount_paise: number;
  is_scratched: boolean;
  status: string;
  expires_at: string | null;
  created_at: string;
  unlocked_at: string | null;
}

export interface StudentWalletLedgerRow {
  id: string;
  entry_type: string;
  amount_paise: number;
  remaining_paise: number;
  description: string;
  expires_at: string | null;
  is_expired: boolean;
  created_at: string;
}

export interface StudentReferralPayload {
  referralCode: string | null;
  shareUrl: string | null;
  posterBaseUrl: string | null;
  walletBalancePaise: number;
  comebackJustGranted?: boolean;
  totalXp: number;
  stats: {
    clicksCount: number;
    signupsCount: number;
    pendingCount: number;
    qualifiedCount: number;
    pendingAmountPaise: number;
    unlockedAmountPaise: number;
    unscratchedCount: number;
  };
  badges: BadgeItem[];
  rewards: StudentRewardRow[];
  unscratchedCards: StudentRewardRow[];
  walletLedger: StudentWalletLedgerRow[];
}

export interface StudentReferralsViewProps {
  onToast: (tone: "success" | "info" | "warning" | "danger", title: string, detail?: string) => void;
  onStartBooking: (serviceId: string) => void;
  onWalletUpdated?: (newBalancePaise: number, unscratchedCount: number) => void;
}

function daysRemaining(iso: string | null): number | null {
  if (!iso) return null;
  const diffMs = new Date(iso).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export function StudentReferralsView({
  onToast,
  onStartBooking,
  onWalletUpdated,
}: StudentReferralsViewProps) {
  const [data, setData] = React.useState<StudentReferralPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [scratchingId, setScratchingId] = React.useState<string | null>(null);
  const [justRevealed, setJustRevealed] = React.useState<{
    id: string;
    amountPaise: number;
  } | null>(null);

  const onToastRef = React.useRef(onToast);
  const onWalletUpdatedRef = React.useRef(onWalletUpdated);
  React.useEffect(() => {
    onToastRef.current = onToast;
    onWalletUpdatedRef.current = onWalletUpdated;
  }, [onToast, onWalletUpdated]);

  const loadData = React.useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/referrals/me", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Could not load referral & wallet rewards.");
      } else {
        setData(json);
        onWalletUpdatedRef.current?.(
          Number(json.walletBalancePaise || 0),
          Number(json.stats?.unscratchedCount || 0)
        );
        if (json.comebackJustGranted) {
          onToastRef.current(
            "success",
            "Welcome Back! ₹40 Comeback Credit Added",
            "Valid for 7 days on bookings ₹499+."
          );
        }
      }
    } catch {
      setError("Network error loading referrals & wallet.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData(true);
  }, [loadData]);

  const handleScratch = async (rewardId: string) => {
    setScratchingId(rewardId);
    try {
      const res = await fetch("/api/referrals/scratch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardId }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not reveal scratch card.");
      }
      const amountPaise = Number(json.amount_paise || 0);
      setJustRevealed({ id: rewardId, amountPaise });
      void confetti({
        particleCount: 80,
        spread: 72,
        origin: { y: 0.62 },
        colors: ["#6366F1", "#8B5CF6", "#10B981", "#F59E0B"],
      });
      onToastRef.current(
        "success",
        `Scratch Card Revealed: ${formatPaise(amountPaise)}!`,
        "Added to your DreamX Wallet (60-day validity)."
      );
      await loadData(false);
    } catch (err: unknown) {
      onToastRef.current(
        "danger",
        "Scratch Failed",
        err instanceof Error ? err.message : "Could not open scratch card."
      );
    } finally {
      setScratchingId(null);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-xs text-[#475569] flex flex-col items-center gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-[#6366F1]" />
        <span>Loading your Scratch Cards, DreamX Wallet &amp; Milestone Posters...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-800 space-y-2">
        <p className="font-bold flex items-center gap-1.5">
          <AlertCircle className="h-4 w-4" />
          {error || "Unable to load referral rewards."}
        </p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="tactile rounded-lg bg-rose-600 px-3 py-1.5 text-white font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const ambassadorGoal = REFERRAL_CONFIG.ambassadorMilestoneCount;
  const ambassadorProgress = Math.min(100, Math.round((data.stats.qualifiedCount / ambassadorGoal) * 100));
  const activeWalletCredits = data.walletLedger.filter(
    (entry) => entry.amount_paise > 0 && entry.remaining_paise > 0 && !entry.is_expired
  );

  return (
    <div className="space-y-6 max-w-6xl">
      {/* 1. Header & Wallet Hero */}
      <MotionCard className="p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] border border-[#E6E4FE] px-3 py-1 text-xs font-semibold text-[#4F46E5]">
              <Gift className="h-3.5 w-3.5" />
              Refer &amp; Earn · Weighted Scratch Cards + DreamX Wallet
            </span>
            <h1 className="text-2xl font-extrabold text-[#0F172A] tracking-tight">
              Invite Peers, Scratch up to ₹100 &amp; Unlock a Free Session
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              Your friends get an instant <strong>₹10–₹100 Welcome Discount</strong> on their first booking (`₹499+`). Once their session finishes, you unlock a{" "}
              <strong>Scratch Card (Win up to ₹100)</strong> for your DreamX Wallet—and 5 completed referrals unlock a <strong>₹599 1:1 Resume &amp; ATS (S02) Voucher</strong>!
            </p>
          </div>

          {/* Wallet Balance Box */}
          <div className="rounded-2xl border border-[#E6E4FE] bg-gradient-to-br from-[#EEF2FF] to-[#F5F3FF] px-5 py-4 flex items-center gap-4 shrink-0">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center shadow-md shadow-[#6366F1]/25">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">
                DreamX Wallet Balance
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono text-[#0F172A] tabular-nums">
                <AnimatedNumber
                  value={Math.round(data.walletBalancePaise / 100)}
                  prefix="₹"
                  indianFormat
                />
              </div>
              <span className="block text-[11px] text-[#475569]">
                Usable on ₹499+ bookings · Non-withdrawable
              </span>
            </div>
          </div>
        </div>

        {/* KPI Funnel Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-3.5">
            <span className="text-[11px] font-semibold text-[#475569] block">Link Clicks</span>
            <span className="text-lg font-extrabold font-mono text-[#0F172A]">
              <AnimatedNumber value={data.stats.clicksCount} />
            </span>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-3.5">
            <span className="text-[11px] font-semibold text-[#475569] block">Friends Joined</span>
            <span className="text-lg font-extrabold font-mono text-[#0F172A]">
              <AnimatedNumber value={data.stats.signupsCount} />
            </span>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-3.5">
            <span className="text-[11px] font-semibold text-[#475569] block">Qualified Sessions</span>
            <span className="text-lg font-extrabold font-mono text-[#10B981]">
              <AnimatedNumber value={data.stats.qualifiedCount} />
            </span>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-3.5">
            <span className="text-[11px] font-semibold text-[#475569] block">Unscratched Cards</span>
            <span className="text-lg font-extrabold font-mono text-[#8B5CF6]">
              <AnimatedNumber value={data.stats.unscratchedCount} />
            </span>
          </div>
        </div>

        {/* 5-Referral Ambassador Progress */}
        <div className="rounded-xl border border-[#E6E4FE] bg-[#EEF2FF]/50 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
              <Award className="h-4 w-4 text-[#6366F1]" />
              DreamX Ambassador Milestone ({data.stats.qualifiedCount} / {ambassadorGoal} Qualified Referrals)
            </span>
            <span className="font-mono font-bold text-[#4F46E5]">
              {data.stats.qualifiedCount >= ambassadorGoal
                ? "₹599 Voucher Unlocked!"
                : `${ambassadorGoal - data.stats.qualifiedCount} more for ₹599 1:1 S02 Voucher`}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-white border border-[#E6E4FE] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] transition-all duration-500"
              style={{ width: `${ambassadorProgress}%` }}
            />
          </div>
        </div>
      </MotionCard>

      {/* 2. Interactive Scratch Card Deck */}
      <MotionCard className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
              <Ticket className="h-4 w-4 text-[#8B5CF6]" />
              <span>Your Referral Scratch Cards (Win up to ₹100)</span>
            </h2>
            <p className="text-xs text-[#475569]">
              Every completed friend referral drops an instant server-verified Scratch Card (₹10–₹100, 60-day validity).
            </p>
          </div>
          {data.walletBalancePaise > 0 && (
            <button
              type="button"
              onClick={() => onStartBooking("S02")}
              className="tactile tactile-target inline-flex items-center gap-1.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <span>Redeem {formatPaise(data.walletBalancePaise)} on 1:1 S02</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <AnimatePresence>
          {justRevealed && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-2xl border border-emerald-300 bg-gradient-to-r from-emerald-50 to-teal-50 p-4 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <Sparkles className="h-6 w-6 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-sm font-extrabold text-emerald-950">
                    You won {formatPaise(justRevealed.amountPaise)} in DreamX Wallet Credits!
                  </p>
                  <p className="text-xs text-emerald-800">
                    Your balance is updated immediately and can be toggled on during checkout.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setJustRevealed(null)}
                className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {data.unscratchedCards.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F9F9FB] p-6 text-center space-y-1.5 text-xs text-[#475569]">
            <Users className="h-6 w-6 text-[#6366F1] mx-auto opacity-80" />
            <p className="font-semibold text-[#0F172A]">No unscratched cards waiting right now</p>
            <p>
              Share your link or Spotify Readiness card below—as soon as a friend finishes their session, your Scratch Card unlocks here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.unscratchedCards.map((card) => {
              const isBusy = scratchingId === card.id;
              return (
                <div
                  key={card.id}
                  className="rounded-2xl border border-[#E6E4FE] bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#4C1D95] text-white p-5 space-y-4 shadow-md"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono uppercase tracking-wider text-indigo-200">
                      Unlocked Scratch Card
                    </span>
                    <Sparkles className="h-4 w-4 text-amber-300" />
                  </div>
                  <div>
                    <p className="text-lg font-extrabold tracking-tight">Win ₹10 – ₹100</p>
                    <p className="text-xs text-indigo-100/80 mt-0.5">
                      Friend session verified! Tap to scratch and credit your Wallet.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleScratch(card.id)}
                    className="tactile tactile-target w-full rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-200 text-[#0F172A] py-2.5 text-xs font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    {isBusy ? "Revealing Prize..." : "Scratch & Reveal Prize ✨"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Active Wallet Credits & Expiry Ledger */}
        {activeWalletCredits.length > 0 && (
          <div className="pt-2 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Active Wallet Credits &amp; Expiries (FIFO Redemption)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {activeWalletCredits.map((credit) => {
                const daysLeft = daysRemaining(credit.expires_at);
                const isComeback = credit.entry_type === "inactivity_comeback_drop";
                return (
                  <div
                    key={credit.id}
                    className={`rounded-xl border p-3 text-xs flex items-center justify-between gap-3 ${
                      isComeback
                        ? "border-amber-200 bg-amber-50/70"
                        : "border-[#E2E8F0] bg-[#F9F9FB]"
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold text-[#0F172A] truncate">
                        {isComeback ? "7-Day Comeback Boost" : credit.description}
                      </p>
                      <p className="text-[11px] text-[#475569] flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {daysLeft !== null ? `Expires in ${daysLeft} day(s)` : "No expiry"}
                      </p>
                    </div>
                    <span className="font-mono font-extrabold text-emerald-700 text-sm shrink-0">
                      {formatPaise(credit.remaining_paise)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </MotionCard>

      {/* 3. Spotify Poster Studio */}
      {data.referralCode && data.shareUrl && data.posterBaseUrl && (
        <SpotifyPosterStudio
          code={data.referralCode}
          shareUrl={data.shareUrl}
          posterBaseUrl={data.posterBaseUrl}
          role="student"
          badges={data.badges}
          onToast={(msg) => onToast("success", msg)}
        />
      )}

      {/* 4. Student Achievement Badges & XP */}
      <BadgeProgressGrid totalXp={data.totalXp} badges={data.badges} roleLabel="Student" />

      {/* 5. Recent Wallet & Reward Activity */}
      {data.walletLedger.length > 0 && (
        <MotionCard className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
            <span>Wallet Transaction Ledger</span>
          </h3>
          <div className="divide-y divide-[#E2E8F0] text-xs">
            {data.walletLedger.slice(0, 10).map((row) => (
              <div key={row.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#0F172A]">{row.description}</p>
                  <p className="text-[11px] font-mono text-[#475569]">
                    {new Date(row.created_at).toLocaleDateString("en-IN")}
                    {row.is_expired ? " · Expired" : ""}
                  </p>
                </div>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    row.amount_paise >= 0 ? "text-emerald-700" : "text-rose-600"
                  }`}
                >
                  {row.amount_paise >= 0 ? `+${formatPaise(row.amount_paise)}` : formatPaise(row.amount_paise)}
                </span>
              </div>
            ))}
          </div>
        </MotionCard>
      )}
    </div>
  );
}
