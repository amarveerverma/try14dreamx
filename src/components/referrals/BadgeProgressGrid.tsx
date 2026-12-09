"use client";

import React from "react";
import { Award, CheckCircle2, Lock, Sparkles } from "lucide-react";

export interface BadgeItem {
  code: string;
  title: string;
  description: string;
  xpPoints: number;
  perkLabel: string;
  unlocked: boolean;
  unlockedAt: string | null;
  accentHex?: string;
}

interface BadgeProgressGridProps {
  totalXp: number;
  badges: BadgeItem[];
  roleLabel: "Mentor" | "Student";
}

export function BadgeProgressGrid({
  totalXp,
  badges,
  roleLabel,
}: BadgeProgressGridProps) {
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-[#5145cd]" />
            <span>{roleLabel} Achievement Badges &amp; XP</span>
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Unlocked automatically from verified sessions, on-time SLAs, reviews, and qualified referrals.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-3.5 py-2 text-right">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-700">
              Total Achievement XP
            </span>
            <span className="font-mono text-base font-extrabold text-[#5145cd] inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              {totalXp.toLocaleString("en-IN")} XP
            </span>
          </div>
          <div className="rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2 text-right">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Unlocked
            </span>
            <span className="font-mono text-base font-extrabold text-zinc-900">
              {unlockedCount}/{badges.length}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {badges.map((badge) => (
          <div
            key={badge.code}
            className={`rounded-xl border p-4 space-y-2 transition-all ${
              badge.unlocked
                ? "border-emerald-200 bg-emerald-50/40"
                : "border-zinc-200 bg-zinc-50/60 opacity-85"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  badge.unlocked
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-zinc-200/80 text-zinc-600"
                }`}
              >
                {badge.unlocked ? (
                  <>
                    <CheckCircle2 className="w-3 h-3" /> Unlocked
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3" /> Locked
                  </>
                )}
              </span>
              <span className="font-mono text-xs font-bold text-[#5145cd]">
                +{badge.xpPoints} XP
              </span>
            </div>

            <div>
              <h4 className="text-sm font-bold text-zinc-900">{badge.title}</h4>
              <p className="text-xs text-zinc-600 mt-0.5 leading-relaxed">
                {badge.description}
              </p>
            </div>

            <div className="pt-1 border-t border-zinc-200/70 text-[11px] font-medium text-indigo-800">
              Perk: {badge.perkLabel}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
