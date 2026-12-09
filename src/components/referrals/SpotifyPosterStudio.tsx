"use client";

import React from "react";
import { Check, Copy, Download, Share2, Sparkles } from "lucide-react";

interface BadgeSummary {
  code: string;
  title: string;
  unlocked: boolean;
  posterTemplate?: string;
}

interface SpotifyPosterStudioProps {
  code: string;
  shareUrl: string;
  posterBaseUrl: string;
  role: "mentor" | "student";
  badges: BadgeSummary[];
  onToast?: (msg: string) => void;
}

export function SpotifyPosterStudio({
  code,
  shareUrl,
  posterBaseUrl,
  role,
  badges,
  onToast,
}: SpotifyPosterStudioProps) {
  const [format, setFormat] = React.useState<"story" | "square">("story");
  const [template, setTemplate] = React.useState<string>(
    role === "mentor" ? "milestone" : "invite"
  );
  const [selectedBadge, setSelectedBadge] = React.useState<string>("");
  const [copied, setCopied] = React.useState(false);
  const [sharing, setSharing] = React.useState(false);

  const unlockedBadges = badges.filter((b) => b.unlocked);

  const previewUrl = React.useMemo(() => {
    const params = new URLSearchParams({
      format,
      template,
    });
    if (selectedBadge) {
      params.set("badge", selectedBadge);
    }
    return `${posterBaseUrl}?${params.toString()}`;
  }, [posterBaseUrl, format, template, selectedBadge]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onToast?.("Referral link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast?.("Could not copy automatically — please copy the link manually.");
    }
  };

  const handleDownloadPoster = async () => {
    try {
      const res = await fetch(previewUrl);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = `dreamx-${code.toLowerCase()}-${format}.png`;
      a.click();
      URL.revokeObjectURL(objUrl);
      onToast?.("Spotify-style poster PNG downloaded!");
    } catch {
      onToast?.("Unable to download poster right now.");
    }
  };

  const handleNativeShare = async () => {
    setSharing(true);
    const shareText =
      role === "mentor"
        ? `Book a verified 1:1 career mentorship session with me on DreamX: ${shareUrl}`
        : `Join me on DreamX for 1:1 mentorship with verified senior engineers & win up to ₹100 welcome reward: ${shareUrl}`;

    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        try {
          const res = await fetch(previewUrl);
          const blob = await res.blob();
          const file = new File([blob], `dreamx-${code.toLowerCase()}.png`, {
            type: "image/png",
          });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: "DreamX Verified Mentorship",
              text: shareText,
              url: shareUrl,
              files: [file],
            });
            return;
          }
        } catch {
          // Fall back to text + url native share
        }
        await navigator.share({
          title: "DreamX Verified Mentorship",
          text: shareText,
          url: shareUrl,
        });
        return;
      }

      window.open(
        `https://wa.me/?text=${encodeURIComponent(shareText)}`,
        "_blank",
        "noopener,noreferrer"
      );
    } catch {
      // User dismissed share sheet cleanly
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-[#5145cd]">
            <Sparkles className="w-3 h-3" />
            <span>Spotify-Style Share Poster Studio</span>
          </div>
          <h3 className="mt-1.5 text-base font-bold text-zinc-900">
            Share Your Milestone Card on Instagram, WhatsApp & LinkedIn
          </h3>
          <p className="text-xs text-zinc-500">
            Every poster carries your QR code &amp; attribution link ({code}). Link previews on social apps unfurl this poster automatically.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-50 p-1 shrink-0">
          <button
            type="button"
            onClick={() => setFormat("story")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              format === "story"
                ? "bg-[#5145cd] text-white shadow-xs"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            Story (9:16)
          </button>
          <button
            type="button"
            onClick={() => setFormat("square")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              format === "square"
                ? "bg-[#5145cd] text-white shadow-xs"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            Post (1:1)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Controls */}
        <div className="lg:col-span-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-zinc-700">
              Poster Style
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(role === "mentor"
                ? [
                    { id: "milestone", label: "Milestone Wrapped" },
                    { id: "testimonial", label: "Credibility Spotlight" },
                    { id: "invite", label: "Direct Booking CTA" },
                  ]
                : [
                    { id: "invite", label: "Win Up to ₹100 Invite" },
                    { id: "readiness", label: "Career Readiness Card" },
                    { id: "milestone", label: "Journey Achievement" },
                  ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTemplate(opt.id)}
                  className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                    template === opt.id
                      ? "border-[#5145cd] bg-indigo-50 text-[#5145cd]"
                      : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {unlockedBadges.length > 0 && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-700">
                Feature Earned Badge (Optional)
              </label>
              <select
                value={selectedBadge}
                onChange={(e) => setSelectedBadge(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-[#5145cd] focus:bg-white focus:outline-none"
              >
                <option value="">Default Profile Milestone</option>
                {unlockedBadges.map((b) => (
                  <option key={b.code} value={b.title}>
                    {b.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Share Link Box */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2">
            <span className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
              Tracked Referral Link
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-800"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              disabled={sharing}
              onClick={handleNativeShare}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5145cd] hover:bg-[#4035b3] px-4 py-2.5 text-xs font-bold text-white shadow-xs disabled:opacity-60 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              {sharing ? "Preparing Card..." : "Share to WhatsApp / Stories"}
            </button>
            <button
              type="button"
              onClick={handleDownloadPoster}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 px-4 py-2.5 text-xs font-semibold text-zinc-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download PNG
            </button>
          </div>
        </div>

        {/* Right Live Poster Preview */}
        <div className="lg:col-span-7 flex justify-center rounded-2xl bg-zinc-950/95 p-5 border border-zinc-800">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="DreamX Shareable Milestone Poster"
            className={
              format === "story"
                ? "w-full max-w-[270px] aspect-[9/16] rounded-2xl shadow-2xl border border-white/15 object-contain"
                : "w-full max-w-[360px] aspect-square rounded-2xl shadow-2xl border border-white/15 object-contain"
            }
          />
        </div>
      </div>
    </div>
  );
}
