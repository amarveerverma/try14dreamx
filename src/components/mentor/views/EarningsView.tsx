"use client";

import * as React from "react";
import { StatusBadge } from "../StatusBadge";
import {
  FinancialLedgerRecord,
  formatINR,
  getServiceById,
  getToneForStatus,
} from "../types";
import {
  calculateApprovedCommercialSplit,
  MENTOR_PAYOUT_PERCENT,
  PLATFORM_COMMISSION_PERCENT,
} from "@/config";
import { Download } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/motion";

export interface ReferralCommissionRow {
  id: string;
  commissionKind: string;
  amountPaise: number;
  status: string;
  createdAt: string;
}

interface EarningsViewProps {
  ledger: FinancialLedgerRecord[];
  referralCommissions?: ReferralCommissionRow[];
  onExportStatementToast: (message: string) => void;
}

type SettlementFilter =
  | "all"
  | "in_escrow"
  | "eligible_for_payout"
  | "paid_out"
  | "refunded";

export function EarningsView({
  ledger,
  referralCommissions = [],
  onExportStatementToast,
}: EarningsViewProps) {
  const [filter, setFilter] = React.useState<SettlementFilter>("all");

  const enriched = React.useMemo(() => {
    return ledger.map((row) => {
      const split = calculateApprovedCommercialSplit(
        row.mentorCalculationBasisPaise || row.grossListedPricePaise
      );
      const subsidyPaise = Math.max(
        0,
        row.grossListedPricePaise - row.studentPaidPaise
      );
      const rawStatus = (row.settlementStatus || "").toLowerCase();
      const bucket: SettlementFilter = rawStatus.includes("paid")
        ? "paid_out"
        : rawStatus.includes("eligible") || rawStatus.includes("payout")
        ? "eligible_for_payout"
        : rawStatus.includes("refund") || rawStatus.includes("forfeit")
        ? "refunded"
        : "in_escrow";
      return { row, split, subsidyPaise, bucket };
    });
  }, [ledger]);

  const filtered = React.useMemo(
    () =>
      filter === "all"
        ? enriched
        : enriched.filter((item) => item.bucket === filter),
    [enriched, filter]
  );

  const counts = React.useMemo(() => {
    const map: Record<SettlementFilter, number> = {
      all: enriched.length,
      in_escrow: 0,
      eligible_for_payout: 0,
      paid_out: 0,
      refunded: 0,
    };
    for (const item of enriched) map[item.bucket] += 1;
    return map;
  }, [enriched]);

  const totals = React.useMemo(() => {
    let totalGrossPaise = 0;
    let totalNetPaise = 0;
    let eligiblePaise = 0;
    let escrowPaise = 0;
    let paidPaise = 0;
    let platformAbsorbedSubsidyPaise = 0;
    let referralUnlockedPaise = 0;

    for (const item of enriched) {
      platformAbsorbedSubsidyPaise += item.subsidyPaise;
      if (item.bucket === "refunded") continue;
      totalGrossPaise += item.split.listPricePaise;
      const net = item.split.mentorNetPaise + item.row.adjustmentPaise;
      totalNetPaise += net;
      if (item.bucket === "paid_out") paidPaise += net;
      else if (item.bucket === "eligible_for_payout") eligiblePaise += net;
      else escrowPaise += net;
    }
    for (const rc of referralCommissions) {
      if (rc.status === "unlocked" || rc.status === "paid_out") {
        referralUnlockedPaise += rc.amountPaise;
        totalNetPaise += rc.amountPaise;
        if (rc.status === "paid_out") paidPaise += rc.amountPaise;
        else eligiblePaise += rc.amountPaise;
      }
    }
    return {
      totalGrossPaise,
      totalNetPaise,
      eligiblePaise,
      escrowPaise,
      paidPaise,
      platformAbsorbedSubsidyPaise,
      referralUnlockedPaise,
    };
  }, [enriched, referralCommissions]);

  const handleExportCsv = () => {
    const header = [
      "Booking Ref",
      "Service",
      "Student",
      "Completed Date",
      "Approved List Price (INR)",
      `Platform Fee ${PLATFORM_COMMISSION_PERCENT}% (INR)`,
      `Mentor Net ${MENTOR_PAYOUT_PERCENT}% (INR)`,
      "Student Paid (INR)",
      "DreamX Discount Subsidy (INR)",
      "Status",
    ].join(",");

    const rows = enriched.map(({ row, split, subsidyPaise }) =>
      [
        row.bookingRef,
        row.serviceId,
        `"${row.studentName.replace(/"/g, '""')}"`,
        row.completedDate,
        (split.listPricePaise / 100).toFixed(2),
        (split.platformFeePaise / 100).toFixed(2),
        (split.mentorNetPaise / 100).toFixed(2),
        (row.studentPaidPaise / 100).toFixed(2),
        (subsidyPaise / 100).toFixed(2),
        row.settlementStatus,
      ].join(",")
    );

    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dreamx-mentor-settlements-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onExportStatementToast("Settlement CSV downloaded.");
  };

  return (
    <div className="space-y-5">
      {/* 1. Header Card (Stitch 09_earnings) */}
      <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#3828B5]">
                {MENTOR_PAYOUT_PERCENT}% Mentor / {PLATFORM_COMMISSION_PERCENT}% Platform Split
              </span>
              <span className="inline-flex items-center rounded-full bg-[#F7F7F8] border border-[#E7E7EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#52525B]">
                Razorpay Route Nodal Escrow
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
              Earnings &amp; Payout Settlement Ledger
            </h1>
            <p className="text-xs sm:text-sm text-[#73737C] max-w-2xl">
              DreamX pays {MENTOR_PAYOUT_PERCENT}% of the approved service list price. Membership discounts, bundles, and promo coupons are 100% absorbed by DreamX.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={ledger.length === 0}
            className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#E7E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#F7F7F8] disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV Statement</span>
          </button>
        </div>
      </div>

      {/* 2. Standalone Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: "all", label: `All (${counts.all})` },
            { id: "in_escrow", label: `In Escrow (${counts.in_escrow})` },
            { id: "eligible_for_payout", label: `Eligible for Payout (${counts.eligible_for_payout})` },
            { id: "paid_out", label: `Paid Out (${counts.paid_out})` },
            { id: "refunded", label: `Refunded (${counts.refunded})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`tactile rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              filter === tab.id
                ? "bg-[#5145CD] text-white border-[#5145CD]"
                : "bg-white text-[#73737C] border-[#E7E7EB] hover:text-[#18181B]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 3. 3-Column Commercial KPI Strip (Stitch 09_earnings) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
              Net Credited / Eligible (80%)
            </span>
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-[#16834A]">
              Razorpay UPI Settled
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#18181B]">
            <AnimatedNumber
              value={Math.round((totals.eligiblePaise + totals.paidPaise) / 100)}
              prefix="₹"
              indianFormat
            />
          </div>
          <p className="text-[11px] font-mono text-[#73737C]">
            Total Gross Basis: {formatINR(totals.totalGrossPaise)} · Cumulative Net:{" "}
            {formatINR(totals.totalNetPaise)}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
              In 48h Escrow Hold
            </span>
            <span className="rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[10px] font-bold text-[#3828B5]">
              Releases post-48h report
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#18181B]">
            <AnimatedNumber
              value={Math.round(totals.escrowPaise / 100)}
              prefix="₹"
              indianFormat
            />
          </div>
          <p className="text-[11px] text-[#73737C]">
            Unlocks automatically upon report delivery &amp; window clearance
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
              Discount Absorption &amp; Referrals
            </span>
            <span className="rounded-full bg-[#EEF2FF] border border-[#C7D2FE] px-2.5 py-0.5 text-[10px] font-bold text-[#3828B5]">
              0% Deduction to Mentor
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#18181B]">
            <AnimatedNumber
              value={Math.round(totals.platformAbsorbedSubsidyPaise / 100)}
              prefix="₹"
              indianFormat
            />{" "}
            <span className="text-base font-bold text-[#52525B]">Subsidized</span>
          </div>
          <p className="text-[11px] font-mono text-[#73737C]">
            Referral Commission Earned: {formatINR(totals.referralUnlockedPaise)}
          </p>
        </div>
      </div>

      {/* 4. Commercial Split Ledger Table */}
      <div className="rounded-2xl bg-white border border-[#E7E7EB] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E7EB] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#18181B]">Commercial Split Ledger</h3>
          <span className="text-[11px] font-mono text-[#73737C]">
            Showing {filtered.length} settlement{filtered.length === 1 ? "" : "s"}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#73737C]">
            No settlement records in this category yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F7F7F8] border-b border-[#E7E7EB] text-[10px] font-bold uppercase tracking-wider text-[#73737C]">
                  <th className="py-3 px-4">Booking Ref</th>
                  <th className="py-3 px-3">Service SKU</th>
                  <th className="py-3 px-3">Student &amp; Paid (₹)</th>
                  <th className="py-3 px-3">List Basis</th>
                  <th className="py-3 px-3">DreamX Subsidy</th>
                  <th className="py-3 px-3">Mentor Net 80%</th>
                  <th className="py-3 px-3">Platform 20%</th>
                  <th className="py-3 px-3">Settlement Status</th>
                  <th className="py-3 px-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E7EB]">
                {filtered.map(({ row, split, subsidyPaise }) => {
                  const svc = getServiceById(row.serviceId);
                  return (
                    <tr key={row.id} className="hover:bg-[#F7F7F8]/60">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#3828B5]">
                        {row.bookingRef}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-[#18181B]">{row.serviceId}</div>
                        <div className="text-[11px] text-[#73737C]">{svc.name}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-mono font-semibold text-[#18181B] tabular-nums">
                          {formatINR(row.studentPaidPaise)}
                        </div>
                        <div className="text-[11px] text-[#73737C]">{row.studentName}</div>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[#18181B] tabular-nums">
                        {formatINR(split.listPricePaise)}
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums">
                        {subsidyPaise > 0 ? (
                          <span className="text-[#5145CD] font-semibold">
                            +{formatINR(subsidyPaise)} Absorbed
                          </span>
                        ) : (
                          <span className="text-[#73737C]">₹0</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 font-mono font-bold text-[#16834A] tabular-nums">
                        {formatINR(split.mentorNetPaise + row.adjustmentPaise)}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[#73737C] tabular-nums">
                        {formatINR(split.platformFeePaise)}
                      </td>
                      <td className="py-3.5 px-3">
                        <StatusBadge
                          label={row.settlementStatus}
                          tone={getToneForStatus(row.settlementStatus)}
                          size="sm"
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[11px] text-[#73737C]">
                        {row.completedDate}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 5. Bottom Referral Commission Credits Strip */}
      <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#18181B]">
            Referral Commission Credits (+5% Direct / +2.5% Cross-Mentor)
          </h3>
          <span className="text-[11px] font-mono font-semibold text-[#16834A]">
            Total Unlocked: {formatINR(totals.referralUnlockedPaise)}
          </span>
        </div>

        {referralCommissions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E7E7EB] bg-[#F7F7F8] p-4 text-center text-xs text-[#73737C]">
            No referral commissions earned yet. Share your milestone poster in the Referrals &amp; Badges tab.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {referralCommissions.map((rc) => (
              <div
                key={rc.id}
                className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-4 py-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#18181B] truncate">
                    {rc.commissionKind === "mentor_direct_5pct"
                      ? "+5% Direct Acquisition Bonus"
                      : "+2.5% Cross-Mentor Finder Fee"}
                  </div>
                  <div className="text-[11px] text-[#73737C] font-mono">
                    {new Date(rc.createdAt).toLocaleDateString("en-IN")} ·{" "}
                    {rc.status.replace(/_/g, " ")}
                  </div>
                </div>
                <span className="font-mono font-bold text-[#16834A] text-sm shrink-0">
                  +{formatINR(rc.amountPaise)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
