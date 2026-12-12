"use client";

import * as React from "react";
import { StatusBadge } from "../StatusBadge";
import { SupportTicketItem, getToneForStatus } from "../types";
import { HelpCircle, Send, Clock, Loader2, CheckCircle2 } from "lucide-react";
import { MotionCard } from "@/components/ui/motion";

interface SupportViewProps {
  tickets: SupportTicketItem[];
  onCreateTicket: (payload: {
    category: string;
    subject: string;
    description: string;
    priority: "low" | "normal" | "high" | "urgent";
  }) => Promise<{ ok: boolean; error?: string }>;
}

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
        text: "Provide both a subject and detailed description.",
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Create Ticket Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4 h-fit"
      >
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-[#5145CD]" />
          <h2 className="text-base font-bold text-[#18181B]">
            Mentor Operations Support Desk
          </h2>
        </div>
        <p className="text-xs text-[#73737C]">
          Raise structured tickets for escrow payouts, booking disputes, pedigree review escalations, or platform bugs.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#73737C] mb-1">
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
              <option value="AI Qualification Appeal">
                AI Qualification Appeal
              </option>
              <option value="Technical Issue">Technical Issue</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#73737C] mb-1">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) =>
                setPriority(
                  e.target.value as "low" | "normal" | "high" | "urgent"
                )
              }
              className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs text-[#18181B]"
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent (Active Session / Payout)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#73737C] mb-1">
            Subject *
          </label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Brief summary of the request..."
            className="w-full rounded-xl border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-2 text-xs text-[#18181B] focus:bg-white focus:border-[#5145CD] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#73737C] mb-1">
            Description *
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Include booking reference (e.g., DX-...), timestamps, and details..."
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
          <span>Submit Support Ticket</span>
        </button>
      </form>

      {/* Ticket History */}
      <MotionCard className="lg:col-span-7 rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#18181B]">
            Your Support Tickets ({tickets.length})
          </h3>
          <span className="text-[11px] text-[#73737C]">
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {t.ticketRef && (
                      <span className="font-mono text-xs font-bold text-[#3828B5]">
                        {t.ticketRef}
                      </span>
                    )}
                    <StatusBadge
                      label={t.status}
                      tone={getToneForStatus(t.status)}
                    />
                    <StatusBadge label={t.priority} tone="neutral" />
                  </div>
                  <span className="text-[11px] font-mono text-[#73737C]">
                    {new Date(t.createdAt).toLocaleDateString("en-IN")}
                  </span>
                </div>
                <div className="text-sm font-bold text-[#18181B]">
                  {t.subject}
                </div>
                <p className="text-xs text-[#73737C] whitespace-pre-wrap">
                  {t.description}
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-[#73737C]">
                  <span>Category: {t.category}</span>
                  {t.slaDeadlineAt && (
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="h-3 w-3" />
                      SLA Target:{" "}
                      {new Date(t.slaDeadlineAt).toLocaleString("en-IN")}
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
      </MotionCard>
    </div>
  );
}
