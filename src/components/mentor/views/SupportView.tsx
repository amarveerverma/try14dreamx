"use client";

import * as React from "react";
import { StatusBadge } from "../StatusBadge";
import { SupportTicketItem, getToneForStatus } from "../types";
import { Send, Clock, Loader2, CheckCircle2 } from "lucide-react";

interface SupportViewProps {
  tickets: SupportTicketItem[];
  onCreateTicket: (payload: {
    category: string;
    subject: string;
    description: string;
    priority: "low" | "normal" | "high" | "urgent";
  }) => Promise<{ ok: boolean; error?: string }>;
}

const PRIORITIES: Array<{
  id: "low" | "normal" | "high" | "urgent";
  label: string;
}> = [
  { id: "low", label: "low" },
  { id: "normal", label: "normal" },
  { id: "high", label: "high" },
  { id: "urgent", label: "urgent" },
];

export function SupportView({ tickets, onCreateTicket }: SupportViewProps) {
  const [category, setCategory] = React.useState("Booking Issue");
  const [priority, setPriority] = React.useState<
    "low" | "normal" | "high" | "urgent"
  >("normal");
  const [subject, setSubject] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    text: string;
    tone: "success" | "error";
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!subject.trim() || !description.trim()) {
      setFeedback({
        text: "Please provide both a subject and detailed description.",
        tone: "error",
      });
      return;
    }

    setBusy(true);
    try {
      const res = await onCreateTicket({
        category,
        subject: subject.trim(),
        description: description.trim(),
        priority,
      });
      if (res.ok) {
        setFeedback({
          text: "Support ticket logged with DreamX Operations Desk.",
          tone: "success",
        });
        setSubject("");
        setDescription("");
      } else {
        setFeedback({
          text: res.error || "Unable to create ticket.",
          tone: "error",
        });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Top Header Banner (Stitch 13_support_desk) */}
      <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
            Mentor Support Desk &amp; Operations Escalation
          </h1>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-semibold text-[#16834A]">
            ● Median Ops Response: &lt; 2h IST
          </span>
        </div>
        <p className="mt-1 text-xs sm:text-sm text-[#73737C]">
          Raise operational tickets for booking disputes, Razorpay escrow reconciliation, anonymous mode incidents, or custom service requests.
        </p>
      </div>

      {/* 2. 12-Col Split: Submit Form (5) + Ticket History (7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#18181B]">
              Submit a Support Ticket
            </h2>
            <span className="font-mono text-[11px] text-[#73737C]">
              SLA: 2h IST
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs text-[#18181B]"
            >
              <option value="Booking Issue">Booking Issue</option>
              <option value="Escrow / Payout">Escrow / Payout</option>
              <option value="Verification / Trust">Verification / Trust</option>
              <option value="AI Qualification Appeal">AI Qualification Appeal</option>
              <option value="Technical Issue">Technical Issue</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
              Priority
            </label>
            <div className="grid grid-cols-4 gap-2">
              {PRIORITIES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPriority(p.id)}
                  className={`tactile rounded-xl border py-2 text-xs font-semibold cursor-pointer transition-colors ${
                    priority === p.id
                      ? "bg-[#EEF2FF] border-[#5145CD] text-[#3828B5]"
                      : "bg-white border-[#E7E7EB] text-[#73737C] hover:text-[#18181B]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Escrow payout batch delay for BK-3012"
              className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs text-[#18181B] focus:bg-white focus:border-[#5145CD] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
              Detailed Description (include Booking Ref if applicable)
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide context, Booking ID (e.g. BK-2991), or Razorpay UTR reference..."
              className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-3 text-xs text-[#18181B] focus:bg-white focus:border-[#5145CD] focus:outline-none"
            />
          </div>

          {feedback && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs ${
                feedback.tone === "success"
                  ? "border-emerald-200 bg-emerald-50 text-[#16834A]"
                  : "border-rose-200 bg-rose-50 text-[#BA1A1A]"
              }`}
            >
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="tactile w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5145CD] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3828B5] disabled:opacity-60 cursor-pointer"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>Submit Ticket to Ops</span>
          </button>
        </form>

        {/* Ticket History */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#18181B]">
              My Support Ticket History ({tickets.length})
            </h3>
            <span className="text-[11px] font-mono text-[#73737C]">
              Tracked via live operations SLA
            </span>
          </div>

          {tickets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E7E7EB] bg-[#F7F7F8] p-8 text-center text-xs text-[#73737C]">
              No support tickets raised yet.
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      {t.ticketRef && (
                        <span className="font-mono text-xs font-bold text-[#3828B5] block">
                          {t.ticketRef}
                        </span>
                      )}
                      <div className="text-sm font-bold text-[#18181B]">{t.subject}</div>
                    </div>
                    <StatusBadge
                      label={t.status}
                      tone={getToneForStatus(t.status)}
                      size="sm"
                    />
                  </div>

                  <p className="text-xs text-[#73737C] whitespace-pre-wrap leading-relaxed">
                    {t.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-[#73737C]">
                    <span className="rounded-md bg-white border border-[#E7E7EB] px-2 py-0.5 font-medium text-[#18181B]">
                      {t.category}
                    </span>
                    <StatusBadge label={t.priority} tone="neutral" size="sm" />
                    <span className="font-mono ml-auto">
                      {new Date(t.createdAt).toLocaleDateString("en-IN")}
                    </span>
                    {t.slaDeadlineAt && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock className="h-3 w-3" />
                        SLA {new Date(t.slaDeadlineAt).toLocaleDateString("en-IN")}
                      </span>
                    )}
                    {t.resolvedAt && (
                      <span className="inline-flex items-center gap-1 text-[#16834A] font-medium">
                        <CheckCircle2 className="h-3 w-3" />
                        Resolved {new Date(t.resolvedAt).toLocaleDateString("en-IN")}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
