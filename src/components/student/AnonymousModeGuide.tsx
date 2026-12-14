"use client";

import * as React from "react";
import { ShieldCheck, EyeOff, Lock, VideoOff, Monitor, Copy, Check } from "lucide-react";

export function AnonymousModeGuide({
  candidateAlias,
  variant = "booking",
  meetingUrl,
  compact = false,
}: {
  candidateAlias?: string | null;
  variant?: "checkout" | "booking" | "brief";
  meetingUrl?: string;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = React.useState(variant !== "booking");
  const [copied, setCopied] = React.useState(false);

  const aliasLabel = candidateAlias || "Candidate #XXX";

  const handleCopyUrl = async () => {
    if (!meetingUrl) return;
    try {
      await navigator.clipboard.writeText(meetingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 text-[11px] text-[#0F172A] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[#3828B5]">
          <EyeOff className="h-3.5 w-3.5 shrink-0" />
          <span>
            Anonymous Mode Active ({aliasLabel}) — How to Stay Hidden Until Session Ends
          </span>
        </div>
        {variant === "booking" && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-[11px] font-semibold text-[#4F46E5] hover:underline cursor-pointer"
          >
            {expanded ? "Hide Guide" : "Show Step-by-Step Guide"}
          </button>
        )}
      </div>

      <p className="text-[#475569] leading-relaxed">
        <strong>Auto-Protected by DreamX:</strong> Your real name, email, phone, LinkedIn, GitHub, and personal links stay masked from the mentor; only your{" "}
        <span className="font-mono font-semibold text-[#3828B5]">{aliasLabel}</span> alias and PII-redacted brief are shared.
      </p>

      {expanded && (
        <div className={`grid grid-cols-1 ${compact ? "" : "sm:grid-cols-2"} gap-2 pt-1`}>
          <div className="rounded-lg border border-indigo-200/80 bg-white p-2.5 space-y-1">
            <p className="font-bold text-[#0F172A] flex items-center gap-1.5">
              <Lock className="h-3 w-3 text-[#6366F1]" />
              1. Keep Brief &amp; Chat PII-Free
            </p>
            <p className="text-[#475569] leading-snug">
              Avoid typing your full name, current company email, or personal portfolio links in your 2 brief questions or booking messages.
            </p>
          </div>
          <div className="rounded-lg border border-indigo-200/80 bg-white p-2.5 space-y-1">
            <p className="font-bold text-[#0F172A] flex items-center gap-1.5">
              <ShieldCheck className="h-3 w-3 text-[#6366F1]" />
              2. Join Meet in Incognito / Alias Gmail
            </p>
            <p className="text-[#475569] leading-snug">
              Google Meet shows your signed-in Google profile name. Copy your Meet link and join via an{" "}
              <strong>Incognito window</strong> (or alias account named {aliasLabel}).
            </p>
          </div>
          <div className="rounded-lg border border-indigo-200/80 bg-white p-2.5 space-y-1">
            <p className="font-bold text-[#0F172A] flex items-center gap-1.5">
              <VideoOff className="h-3 w-3 text-[#6366F1]" />
              3. Keep Camera OFF
            </p>
            <p className="text-[#475569] leading-snug">
              Disable your webcam before joining so only your voice is present during the mock interview.
            </p>
          </div>
          <div className="rounded-lg border border-indigo-200/80 bg-white p-2.5 space-y-1">
            <p className="font-bold text-[#0F172A] flex items-center gap-1.5">
              <Monitor className="h-3 w-3 text-[#6366F1]" />
              4. Share Only a Single Tab
            </p>
            <p className="text-[#475569] leading-snug">
              If whiteboarding/coding, share only one Incognito tab (e.g., Excalidraw or anonymous sandbox)—never share your entire desktop.
            </p>
          </div>
        </div>
      )}

      {meetingUrl && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200/80 bg-white px-2.5 py-1.5">
          <span className="font-mono text-[10px] text-[#475569] truncate max-w-[260px]">
            {meetingUrl}
          </span>
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            className="inline-flex items-center gap-1 rounded-md bg-indigo-50 border border-indigo-200 px-2 py-1 text-[10px] font-bold text-[#4F46E5] hover:bg-indigo-100 cursor-pointer"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? "Copied for Incognito" : "Copy Meet Link"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
