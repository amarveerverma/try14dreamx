"use client";

import React from "react";
import { AlertCircle, Check, Clock, RefreshCw } from "lucide-react";

export interface ResolutionRefundTracking {
  id?: string;
  amountPaise: number;
  status: "initiated" | "processing" | "completed" | "failed";
  providerRefundId?: string | null;
  refundArn?: string | null;
  reason?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface BookingResolutionStepperProps {
  finalPaidPaise: number;
  status: string;
  rawStatus?: string;
  paymentStatus: string;
  dateLabel: string;
  timeLabel: string;
  rescheduleCount?: number;
  rescheduledAt?: string | null;
  originalSessionStartIso?: string | null;
  cancelledByRole?: string | null;
  cancellationOutcome?: string | null;
  cancellationReason?: string | null;
  refundTracking?: ResolutionRefundTracking | null;
}

interface StepItem {
  title: string;
  subtitle: string;
  state: "done" | "current" | "pending" | "danger";
}

function formatInr(paise: number): string {
  return `₹${Math.round((paise || 0) / 100).toLocaleString("en-IN")}`;
}

export function BookingResolutionStepper({
  finalPaidPaise,
  status,
  rawStatus,
  paymentStatus,
  dateLabel,
  timeLabel,
  rescheduleCount = 0,
  originalSessionStartIso,
  cancelledByRole,
  cancellationOutcome,
  cancellationReason,
  refundTracking,
}: BookingResolutionStepperProps) {
  const isCancelledOrRefunded =
    rawStatus === "cancelled" ||
    rawStatus === "refunded" ||
    status === "Cancelled" ||
    Boolean(refundTracking) ||
    Boolean(cancelledByRole);

  const isRescheduled = !isCancelledOrRefunded && rescheduleCount > 0;

  if (!isCancelledOrRefunded && !isRescheduled) {
    return null;
  }

  let steps: StepItem[] = [];
  let headerTitle = "Live Refund & Cancellation Status";
  let badgeLabel = "";
  let badgeTone = "bg-zinc-100 text-zinc-700 border-zinc-200";

  if (isRescheduled) {
    headerTitle = "Rescheduled Session Tracker";
    badgeLabel = `Free 1-Time Reschedule Used (${rescheduleCount}/1)`;
    badgeTone = "bg-indigo-50 text-[#5145cd] border-indigo-200";
    steps = [
      {
        title: "Payment Kept",
        subtitle: `${formatInr(finalPaidPaise)} applied`,
        state: "done",
      },
      {
        title: "Rescheduled",
        subtitle: "₹0 extra fee",
        state: "done",
      },
      {
        title: "New Slot Locked",
        subtitle: `${dateLabel} · ${timeLabel}`,
        state: "done",
      },
      {
        title: status === "Completed" ? "Completed" : "Upcoming Session",
        subtitle: status === "Completed" ? "Delivered" : "Mentor notified",
        state: status === "Completed" ? "done" : "current",
      },
    ];
  } else {
    const isMentorChoicePending = cancellationOutcome === "mentor_cancelled_choice_pending";
    const isZeroRefund =
      cancellationOutcome === "student_cancelled_late_no_refund" ||
      cancellationOutcome === "student_cancelled_0_refund";
    const isRescheduleCredit = cancellationOutcome === "mentor_cancelled_reschedule_credit";
    const isRefundSettled = refundTracking
      ? refundTracking.status === "completed"
      : paymentStatus === "Refund Completed" || rawStatus === "refunded";
    const isRefundFailed = refundTracking?.status === "failed";

    if (isRefundSettled) {
      badgeLabel = "Refund Settled";
      badgeTone = "bg-emerald-50 text-emerald-700 border-emerald-200";
    } else if (isMentorChoicePending) {
      badgeLabel = "Student Choice Pending";
      badgeTone = "bg-amber-50 text-amber-800 border-amber-200";
    } else if (isZeroRefund) {
      badgeLabel = "Late Cancel (<1h) · ₹0 Refund";
      badgeTone = "bg-rose-50 text-rose-700 border-rose-200";
    } else if (isRefundFailed) {
      badgeLabel = "Refund Retry Needed";
      badgeTone = "bg-rose-50 text-rose-700 border-rose-200";
    } else if (isRescheduleCredit) {
      badgeLabel = "Free Reschedule Credit Ready";
      badgeTone = "bg-indigo-50 text-[#5145cd] border-indigo-200";
    } else {
      badgeLabel = "Refund Processing (5–7 Days)";
      badgeTone = "bg-indigo-50 text-[#5145cd] border-indigo-200";
    }

    steps = [
      {
        title: "Paid",
        subtitle: formatInr(finalPaidPaise),
        state: "done",
      },
      {
        title: "Cancelled",
        subtitle:
          cancelledByRole === "mentor"
            ? "By Mentor"
            : cancelledByRole === "student"
            ? "By Student"
            : "Booking Cancelled",
        state: "done",
      },
      isMentorChoicePending
        ? {
            title: "Your Choice",
            subtitle: "Pick slot or refund",
            state: "current",
          }
        : isZeroRefund
        ? {
            title: "Late Policy (<1h)",
            subtitle: "₹0 eligible",
            state: "danger",
          }
        : isRescheduleCredit
        ? {
            title: "Slot Credit",
            subtitle: "Free slot unlocked",
            state: "done",
          }
        : {
            title: "Refund Initiated",
            subtitle: `${formatInr(refundTracking?.amountPaise ?? finalPaidPaise)} approved`,
            state: "done",
          },
      isRefundSettled
        ? {
            title: "Settled",
            subtitle: "Credited to Bank/UPI",
            state: "done",
          }
        : isRefundFailed
        ? {
            title: "Bank Retry",
            subtitle: "Support notified",
            state: "danger",
          }
        : isZeroRefund
        ? {
            title: "Closed",
            subtitle: "No refund due",
            state: "done",
          }
        : isMentorChoicePending || isRescheduleCredit
        ? {
            title: "Completion",
            subtitle: isRescheduleCredit ? "Confirm new slot" : "Waiting selection",
            state: "pending",
          }
        : {
            title: "Settlement",
            subtitle: refundTracking?.providerRefundId
              ? "Bank clearing (5–7d)"
              : "Gateway processing",
            state: "current",
          },
    ];
  }

  const originalIstLabel = originalSessionStartIso
    ? new Date(originalSessionStartIso).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      })
    : null;

  return (
    <div className="mt-4 rounded-xl border border-zinc-200/90 bg-zinc-50/80 p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isRescheduled ? (
            <RefreshCw className="h-3.5 w-3.5 text-[#5145cd]" />
          ) : (
            <Clock className="h-3.5 w-3.5 text-zinc-600" />
          )}
          <span className="text-xs font-bold text-zinc-900">{headerTitle}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeTone}`}
          >
            {badgeLabel}
          </span>
          {refundTracking?.providerRefundId && (
            <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-mono text-[11px] text-zinc-700">
              ID: {refundTracking.providerRefundId}
            </span>
          )}
          {refundTracking?.refundArn && (
            <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-mono text-[11px] text-zinc-700">
              ARN: {refundTracking.refundArn}
            </span>
          )}
        </div>
      </div>

      {/* 4-Step Progress Track */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        {steps.map((step, idx) => {
          const circleClass =
            step.state === "done"
              ? "bg-emerald-600 border-emerald-600 text-white"
              : step.state === "current"
              ? "bg-[#5145cd] border-[#5145cd] text-white ring-4 ring-indigo-100"
              : step.state === "danger"
              ? "bg-rose-600 border-rose-600 text-white"
              : "bg-white border-zinc-300 text-zinc-400";

          const lineActive = step.state === "done";

          return (
            <div key={step.title} className="relative flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <div
                  className={`h-6 w-6 rounded-full border flex items-center justify-center text-[11px] font-bold shrink-0 ${circleClass}`}
                >
                  {step.state === "done" ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : step.state === "danger" ? (
                    <AlertCircle className="h-3.5 w-3.5" />
                  ) : (
                    idx + 1
                  )}
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={`hidden sm:block h-0.5 flex-1 rounded-full ${
                      lineActive ? "bg-emerald-500" : "bg-zinc-200"
                    }`}
                  />
                )}
              </div>
              <div className="pr-1">
                <p
                  className={`text-xs font-semibold leading-tight ${
                    step.state === "pending" ? "text-zinc-500" : "text-zinc-900"
                  }`}
                >
                  {step.title}
                </p>
                <p className="text-[11px] text-zinc-600 leading-tight mt-0.5">{step.subtitle}</p>
              </div>
            </div>
          );
        })}
      </div>

      {(originalIstLabel || cancellationReason) && (
        <div className="pt-1 border-t border-zinc-200/70 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-600">
          {originalIstLabel && (
            <span>
              Original slot: <strong className="text-zinc-800">{originalIstLabel} IST</strong>
            </span>
          )}
          {cancellationReason && (
            <span>
              Note: <strong className="text-zinc-800">{cancellationReason}</strong>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
