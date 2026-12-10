"use client";

import * as React from "react";
import {
  MessageSquare,
  Send,
  Sparkles,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  ListChecks,
} from "lucide-react";

interface ChatMessage {
  id: string;
  sender_role: "student" | "mentor" | "admin";
  body: string;
  ai_assisted?: boolean;
  created_at: string;
}

export function BookingChatDrawer({
  bookingId,
  viewerRole,
  onTasksExtracted,
}: {
  bookingId: string;
  viewerRole: "student" | "mentor";
  onTasksExtracted?: () => Promise<void> | void;
}) {
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [aiBusy, setAiBusy] = React.useState(false);
  const [aiNote, setAiNote] = React.useState<string | null>(null);
  const [privacyNotice, setPrivacyNotice] = React.useState<string | null>(null);

  const loadMessages = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/messages`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && Array.isArray(json.messages)) {
        setMessages(json.messages);
      }
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  React.useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setSending(true);
    setPrivacyNotice(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text, aiAssisted: false }),
      });
      const json = await res.json();
      if (res.ok && json.message) {
        setMessages((prev) => [...prev, json.message]);
        setInput("");
        if (json.privacyAlert?.hasSensitivePii) {
          setPrivacyNotice(
            json.privacyAlert.findings
              .map((f: { advice: string }) => f.advice)
              .join(" ")
          );
        }
        // Trigger background comm quality monitor cleanly (fire-and-forget)
        void fetch("/api/ai/comm-monitor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookingId }),
        }).catch(() => {});
      }
    } finally {
      setSending(false);
    }
  };

  const runAiAssist = async (
    mode: "summarize" | "ask" | "extract_tasks" | "draft_reply"
  ) => {
    setAiBusy(true);
    setAiNote(null);
    try {
      const res = await fetch("/api/ai/chat-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          mode,
          question: mode === "ask" ? input.trim() || "Summarize open next steps" : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAiNote(json.error || "AI assistant unavailable right now.");
        return;
      }
      if (mode === "draft_reply" && json.replyText) {
        setInput(json.replyText);
        setAiNote("Draft loaded below — review and edit freely before sending.");
      } else if (mode === "extract_tasks") {
        setAiNote(
          json.tasksSaved > 0
            ? `Saved ${json.tasksSaved} task(s) from mentor chat directly into your Career Journey.`
            : json.replyText || "No new action tasks extracted yet."
        );
        if (json.tasksSaved > 0 && onTasksExtracted) {
          await onTasksExtracted();
        }
      } else {
        setAiNote(json.replyText || json.summary || "Summary generated.");
      }
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
          <MessageSquare className="h-4 w-4 text-[#6366F1]" />
          <span>Booking Chat &amp; AI Assistant</span>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] text-[#475569] bg-white border border-[#E2E8F0] rounded-full px-2 py-0.5">
          <ShieldCheck className="h-3 w-3 text-emerald-600" />
          Monitored for response SLA &amp; on-platform safety
        </span>
      </div>

      {/* Thread */}
      <div className="max-h-56 overflow-y-auto space-y-2 rounded-lg bg-white border border-[#E2E8F0] p-3">
        {loading ? (
          <div className="py-6 text-center text-[#475569] flex items-center justify-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6366F1]" />
            Loading chat thread...
          </div>
        ) : messages.length === 0 ? (
          <p className="py-4 text-center text-[#475569]">
            No messages yet. Align on questions, artifact details, or follow-ups here.
          </p>
        ) : (
          messages.map((m) => {
            const isOwn = m.sender_role === viewerRole;
            return (
              <div
                key={m.id}
                className={`rounded-lg px-3 py-2 max-w-[85%] ${
                  isOwn
                    ? "ml-auto bg-[#EEF2FF] border border-[#E6E4FE] text-[#0F172A]"
                    : "mr-auto bg-[#F9F9FB] border border-[#E2E8F0] text-[#0F172A]"
                }`}
              >
                <div className="flex items-center justify-between gap-3 text-[10px] text-[#475569] mb-0.5">
                  <span className="font-bold uppercase">{m.sender_role}</span>
                  <span>
                    {new Date(m.created_at).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Asia/Kolkata",
                    })}
                  </span>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
              </div>
            );
          })
        )}
      </div>

      {/* AI Helper Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={aiBusy}
          onClick={() => void runAiAssist("summarize")}
          className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-900 hover:bg-violet-100 cursor-pointer"
        >
          <Sparkles className="h-3 w-3 text-[#8B5CF6]" />
          Summarize Thread
        </button>
        {viewerRole === "mentor" ? (
          <button
            type="button"
            disabled={aiBusy}
            onClick={() => void runAiAssist("draft_reply")}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-[#5145cd] hover:bg-indigo-100 cursor-pointer"
          >
            <Sparkles className="h-3 w-3" />
            AI Draft Reply (Editable)
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => void runAiAssist("ask")}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-[#5145cd] hover:bg-indigo-100 cursor-pointer"
            >
              <Sparkles className="h-3 w-3" />
              Ask Career AI
            </button>
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => void runAiAssist("extract_tasks")}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <ListChecks className="h-3 w-3" />
              Turn Advice into Journey Tasks
            </button>
          </>
        )}
      </div>

      {aiNote && (
        <div className="rounded-lg border border-violet-200 bg-violet-50/70 px-3 py-2 text-[11px] text-violet-950">
          {aiNote}
        </div>
      )}

      {privacyNotice && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 flex items-start gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
          <span>{privacyNotice}</span>
        </div>
      )}

      {/* Message Composer */}
      <form onSubmit={handleSend} className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            viewerRole === "mentor"
              ? "Write message or use AI Draft Reply above..."
              : "Ask mentor or type career question..."
          }
          className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#6366F1] focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="tactile inline-flex items-center gap-1 rounded-lg bg-[#6366F1] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-50 cursor-pointer"
        >
          {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Send
        </button>
      </form>
    </div>
  );
}
