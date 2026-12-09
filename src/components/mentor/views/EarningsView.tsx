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
import { Download, ShieldCheck, Wallet, Clock, Info } from "lucide-react";
import { MotionCard, AnimatedNumber } from "@/components/ui/motion";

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

  const totals = React.useMemo(() => {
    let totalNetPaise = 0;
    let eligiblePaise = 0;
    let escrowPaise = 0;
    let paidPaise = 0;
    let platformAbsorbedSubsidyPaise = 0;
    let referralUnlockedPaise = 0;

    for (const item of enriched) {
      platformAbsorbedSubsidyPaise += item.subsidyPaise;
      if (item.bucket === "refunded") continue;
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
    <div className="space-y-6">
      {/* Header + 80/20 Protection Notice */}
      <div className="rounded-xl bg-white border border-[#e7e7eb] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge
                label={`${MENTOR_PAYOUT_PERCENT}% Mentor Net • ${PLATFORM_COMMISSION_PERCENT}% Commission`}
                tone="success"
              />
              <StatusBadge label="Discount Non-Dilution Protected" tone="primary" />
            </div>
            <h2 className="mt-2 text-lg font-bold text-[#171717]">
              Earnings & Nodal Escrow Settlements
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#66666f]">
              Every payout is anchored to your approved list price. Student Pro/Elite or bundle discounts are absorbed strictly by DreamX.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={ledger.length === 0}
            className="tactile tactile-target inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F9F9FB] px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#EEF2FF] disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Statement CSV</span>
          </button>
        </div>

        {/* Summary KPI Cards */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <MotionCard className="p-4">
            <div className="flex items-center justify-between text-xs text-[#475569]">
              <span>Cumulative Net Earned (80%)</span>
              <Wallet className="h-4 w-4 text-[#6366F1]" />
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono text-[#0F172A] tabular-nums">
              <AnimatedNumber
                value={Math.round(totals.totalNetPaise / 100)}
                prefix="₹"
                indianFormat
              />
            </div>
          </MotionCard>

          <MotionCard className="border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex items-center justify-between text-xs text-emerald-800">
              <span>Eligible / Paid Out</span>
              <ShieldCheck className="h-4 w-4 text-[#10B981]" />
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono text-emerald-900 tabular-nums">
              <AnimatedNumber
                value={Math.round((totals.eligiblePaise + totals.paidPaise) / 100)}
                prefix="₹"
                indianFormat
              />
            </div>
          </MotionCard>

          <MotionCard className="border-amber-200 bg-amber-50/50 p-4">
            <div className="flex items-center justify-between text-xs text-amber-800">
              <span>Held in Escrow (48h Report)</span>
              <Clock className="h-4 w-4 text-[#F59E0B]" />
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono text-amber-900 tabular-nums">
              <AnimatedNumber
                value={Math.round(totals.escrowPaise / 100)}
                prefix="₹"
                indianFormat
              />
            </div>
          </MotionCard>

          <MotionCard className="p-4">
            <div className="flex items-center justify-between text-xs text-[#475569]">
              <span>DreamX Discount Absorbed</span>
              <Info className="h-4 w-4 text-[#475569]" />
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono text-[#0F172A] tabular-nums">
              <AnimatedNumber
                value={Math.round(totals.platformAbsorbedSubsidyPaise / 100)}
                prefix="₹"
                indianFormat
              />
            </div>
          </MotionCard>
        </div>
      </div>

      {/* Filter Tabs + Ledger Table */}
      <div className="rounded-xl bg-white border border-[#e7e7eb] p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: "All Records" },
              { id: "in_escrow", label: "In Escrow" },
              { id: "eligible_for_payout", label: "Eligible for Payout" },
              { id: "paid_out", label: "Paid Out" },
              { id: "refunded", label: "Refunded / Forfeited" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                filter === tab.id
                  ? "bg-[#5145cd] text-white border-[#5145cd]"
                  : "bg-[#fafafc] text-[#66666f] border-[#e7e7eb] hover:text-[#171717]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#e7e7eb] bg-[#fafafc] p-8 text-center text-xs text-[#66666f]">
            No settlement records in this category yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e7e7eb] text-[11px] font-semibold uppercase tracking-wider text-[#66666f]">
                  <th className="py-2.5 pr-4">Booking / Service</th>
                  <th className="py-2.5 pr-4">Student & Paid</th>
                  <th className="py-2.5 pr-4">Approved List Price</th>
                  <th className="py-2.5 pr-4">Fee (20%)</th>
                  <th className="py-2.5 pr-4">Mentor Net (80%)</th>
                  <th className="py-2.5">Settlement Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e7e7eb] text-xs">
                {filtered.map(({ row, split, subsidyPaise }) => {
                  const svc = getServiceById(row.serviceId);
                  return (
                    <tr key={row.id} className="hover:bg-[#fafafc]">
                      <td className="py-3 pr-4">
                        <div className="font-mono font-bold text-[#171717]">
                          {row.bookingRef}
                        </div>
                        <div className="text-[11px] text-[#66666f]">
                          {row.serviceId} • {svc.name}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-[#171717]">
                          {row.studentName}
                        </div>
                        <div className="text-[11px] text-[#66666f]">
                          Paid {formatINR(row.studentPaidPaise)}
                          {subsidyPaise > 0
                            ? ` (DreamX subsidized ${formatINR(subsidyPaise)})`
                            : ""}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-semibold text-[#171717] tabular-nums">
                        {formatINR(split.listPricePaise)}
                      </td>
                      <td className="py-3 pr-4 text-zinc-600 tabular-nums">
                        -{formatINR(split.platformFeePaise)}
                      </td>
                      <td className="py-3 pr-4 font-bold text-emerald-700 tabular-nums">
                        {formatINR(split.mentorNetPaise + row.adjustmentPaise)}
                      </td>
                      <td className="py-3">
                        <StatusBadge
                          label={row.settlementStatus}
                          tone={getToneForStatus(row.settlementStatus)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Referral Acquisition Commissions (+5% Direct / +2.5% Cross) */}
      <div className="rounded-xl bg-white border border-[#e7e7eb] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#171717]">
              Referral Acquisition Commissions (+5% Direct / +2.5% Cross-Mentor)
            </h3>
            <p className="text-xs text-[#66666f]">
              Paid directly to your verified bank account alongside completed settlement batches.
            </p>
          </div>
          <span className="font-mono text-sm font-bold text-emerald-700">
            Total Unlocked: {formatINR(totals.referralUnlockedPaise)}
          </span>
        </div>

        {referralCommissions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#e7e7eb] bg-[#fafafc] p-6 text-center text-xs text-[#66666f]">
            No referral commissions earned yet. Share your Spotify milestone poster in the Referrals &amp; Badges tab.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e7e7eb] text-[11px] font-semibold uppercase tracking-wider text-[#66666f]">
                  <th className="py-2 pr-4">Commission Type</th>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Bonus (INR)</th>
                  <th className="py-2">Bank Payout Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e7e7eb]">
                {referralCommissions.map((rc) => (
                  <tr key={rc.id}>
                    <td className="py-2.5 pr-4 font-semibold text-[#171717]">
                      {rc.commissionKind === "mentor_direct_5pct"
                        ? "Mentor Direct Link (+5% Bonus)"
                        : "Platform Cross-Booking (+2.5%)"}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-zinc-500">
                      {new Date(rc.createdAt).toLocaleDateString("en-IN")}
                    </td>
                    <td className="py-2.5 pr-4 font-mono font-bold text-emerald-700">
                      +{formatINR(rc.amountPaise)}
                    </td>
                    <td className="py-2.5">
                      <StatusBadge
                        label={
                          rc.status === "paid_out"
                            ? "Paid to Bank"
                            : rc.status === "unlocked"
                            ? "Eligible for Payout"
                            : rc.status === "voided_refund"
                            ? "Voided (Refunded)"
                            : "Pending Session Completion"
                        }
                        tone={
                          rc.status === "paid_out" || rc.status === "unlocked"
                            ? "success"
                            : rc.status === "voided_refund"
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
      </div>
    </div>
  );
}
