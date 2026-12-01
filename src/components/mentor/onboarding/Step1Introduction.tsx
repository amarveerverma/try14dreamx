"use client";

import * as React from "react";
import {
  Camera,
  ExternalLink,
  Globe,
  MapPin,
  Plus,
  Save,
  Trash2,
  User,
  X,
} from "lucide-react";
import type { OnboardingDraftFormState } from "./types";

interface Step1IntroductionProps {
  state: OnboardingDraftFormState;
  userEmail: string;
  onChange: (patch: Partial<OnboardingDraftFormState>) => void;
  onSaveDraftNow: () => Promise<void>;
  isSaving: boolean;
}

const SUGGESTED_LANGUAGES = [
  "English",
  "Hindi",
  "Tamil",
  "Telugu",
  "Kannada",
  "Marathi",
  "Bengali",
  "Malayalam",
  "Gujarati",
];

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSize = 280;
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported in this browser."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error("Invalid image file."));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

export function Step1Introduction({
  state,
  userEmail,
  onChange,
  onSaveDraftNow,
  isSaving,
}: Step1IntroductionProps) {
  const [customLanguage, setCustomLanguage] = React.useState("");
  const [photoError, setPhotoError] = React.useState<string | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setPhotoError(null);
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setPhotoError("Upload a PNG, JPG, or WebP photo.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Photo file must be under 5 MB.");
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onChange({ photoUrl: dataUrl });
    } catch (err: unknown) {
      setPhotoError(
        err instanceof Error ? err.message : "Could not process profile photo."
      );
    }
  };

  const toggleLanguage = (lang: string) => {
    const exists = state.languages.includes(lang);
    onChange({
      languages: exists
        ? state.languages.filter((l) => l !== lang)
        : [...state.languages, lang],
    });
  };

  const handleAddCustomLanguage = () => {
    const trimmed = customLanguage.trim();
    if (!trimmed) return;
    if (!state.languages.includes(trimmed)) {
      onChange({ languages: [...state.languages, trimmed] });
    }
    setCustomLanguage("");
  };

  const initials = (state.fullName || "DX")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#e7e7eb]">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6b4c3b] bg-[#f6f1ed] px-2.5 py-0.5 rounded-full">
            Step 1 of 10 • Identity &amp; Story
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#171717] mt-2">
            Professional Introduction
          </h1>
          <p className="text-xs sm:text-sm text-[#66666f] mt-1">
            Introduce yourself to DreamX candidates. Your personal email ({userEmail}) stays private for bookings and escrow notifications.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onSaveDraftNow()}
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2 text-xs font-bold text-[#171717] hover:bg-zinc-100 self-start disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5 text-[#5145cd]" />
          <span>{isSaving ? "Saving..." : "Save Step"}</span>
        </button>
      </div>

      {/* Profile Photo Upload & URL */}
      <div className="rounded-2xl border border-[#e7e7eb] bg-[#fafafc] p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="h-20 w-20 rounded-2xl bg-white border border-[#e7e7eb] flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
          {state.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={state.photoUrl}
              alt={state.fullName || "Mentor profile"}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-lg font-extrabold text-[#5145cd] flex items-center gap-1">
              {state.fullName ? initials : <User className="h-6 w-6" />}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2.5">
          <div>
            <div className="text-xs font-bold text-[#171717]">
              Profile Photo
            </div>
            <p className="text-[11px] text-[#66666f]">
              Candidates trust real mentors with clear headshots. Upload a square PNG/JPG or paste an HTTPS image URL.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145cd] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#4035b3] cursor-pointer">
              <Camera className="h-3.5 w-3.5" />
              <span>Upload Photo</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handlePhotoUpload}
              />
            </label>

            {state.photoUrl && (
              <button
                type="button"
                onClick={() => onChange({ photoUrl: "" })}
                className="inline-flex items-center gap-1 rounded-xl border border-[#e7e7eb] bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>

          {!state.photoUrl.startsWith("data:") && (
            <input
              type="url"
              value={state.photoUrl}
              onChange={(e) => onChange({ photoUrl: e.target.value })}
              placeholder="Or paste HTTPS photo URL (https://...)"
              className="w-full rounded-xl border border-[#e7e7eb] bg-white px-3 py-2 text-xs text-[#171717]"
            />
          )}

          {photoError && (
            <p className="text-[11px] font-medium text-rose-600">{photoError}</p>
          )}
        </div>
      </div>

      {/* Primary Identity & Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="intro-full-name"
            className="block text-xs font-bold text-[#171717] mb-1.5"
          >
            Full Legal Name *
          </label>
          <input
            id="intro-full-name"
            type="text"
            value={state.fullName}
            onChange={(e) => onChange({ fullName: e.target.value })}
            placeholder="e.g., Priya Sharma"
            className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#5145cd] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="intro-location"
            className="block text-xs font-bold text-[#171717] mb-1.5"
          >
            Location (City, Country) *
          </label>
          <div className="relative">
            <MapPin className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="intro-location"
              type="text"
              value={state.location}
              onChange={(e) => onChange({ location: e.target.value })}
              placeholder="e.g., Bengaluru, India"
              className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] pl-10 pr-3.5 py-2.5 text-sm text-[#171717] focus:border-[#5145cd] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="intro-headline"
            className="block text-xs font-bold text-[#171717] mb-1.5"
          >
            Professional Headline *
          </label>
          <input
            id="intro-headline"
            type="text"
            value={state.headline}
            onChange={(e) => onChange({ headline: e.target.value })}
            placeholder="e.g., Staff Backend Engineer • Ex-Razorpay • Distributed Systems & L5/L6 Interview Loops"
            className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#5145cd] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="intro-bio"
              className="block text-xs font-bold text-[#171717]"
            >
              Professional Introduction &amp; Mentoring Approach *
            </label>
            <span className="text-[11px] font-mono text-[#66666f]">
              {state.bio.trim().length} chars (min 25)
            </span>
          </div>
          <textarea
            id="intro-bio"
            rows={4}
            value={state.bio}
            onChange={(e) => onChange({ bio: e.target.value })}
            placeholder="Describe your industry background, hiring bar experience, and how you help candidates make measurable progress..."
            className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2.5 text-sm text-[#171717] leading-relaxed focus:border-[#5145cd] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="intro-linkedin"
            className="block text-xs font-bold text-[#171717] mb-1.5"
          >
            LinkedIn Profile URL
          </label>
          <div className="relative">
            <ExternalLink className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="intro-linkedin"
              type="url"
              value={state.linkedinUrl}
              onChange={(e) => onChange({ linkedinUrl: e.target.value })}
              placeholder="https://linkedin.com/in/your-handle"
              className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] pl-10 pr-3.5 py-2.5 text-sm text-[#171717] focus:border-[#5145cd] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="intro-portfolio"
            className="block text-xs font-bold text-[#171717] mb-1.5"
          >
            Portfolio / GitHub / Website URL
          </label>
          <div className="relative">
            <Globe className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="intro-portfolio"
              type="url"
              value={state.portfolioUrl}
              onChange={(e) => onChange({ portfolioUrl: e.target.value })}
              placeholder="https://github.com/username or personal site"
              className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] pl-10 pr-3.5 py-2.5 text-sm text-[#171717] focus:border-[#5145cd] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="intro-phone"
            className="block text-xs font-bold text-[#171717] mb-1.5"
          >
            Mobile / WhatsApp (for Urgent Dispatch Alerts)
          </label>
          <input
            id="intro-phone"
            type="tel"
            value={state.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
            placeholder="+91 98765 43210"
            className="w-full rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#5145cd] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Languages */}
      <div className="space-y-3 pt-2">
        <label className="block text-xs font-bold text-[#171717]">
          Mentoring Languages *
        </label>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_LANGUAGES.map((lang) => {
            const active = state.languages.includes(lang);
            return (
              <button
                key={lang}
                type="button"
                onClick={() => toggleLanguage(lang)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  active
                    ? "bg-[#5145cd] text-white border-[#5145cd]"
                    : "bg-[#fafafc] text-[#171717] border-[#e7e7eb] hover:border-zinc-300"
                }`}
              >
                {lang}
              </button>
            );
          })}
          {state.languages
            .filter((l) => !SUGGESTED_LANGUAGES.includes(l))
            .map((custom) => (
              <span
                key={custom}
                className="inline-flex items-center gap-1 rounded-full bg-[#5145cd] px-3 py-1.5 text-xs font-semibold text-white"
              >
                {custom}
                <button
                  type="button"
                  onClick={() => toggleLanguage(custom)}
                  aria-label={`Remove ${custom}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
        </div>

        <div className="flex items-center gap-2 max-w-sm">
          <input
            type="text"
            value={customLanguage}
            onChange={(e) => setCustomLanguage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustomLanguage();
              }
            }}
            placeholder="Add another language..."
            className="flex-1 rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-3 py-2 text-xs text-[#171717]"
          />
          <button
            type="button"
            onClick={handleAddCustomLanguage}
            className="inline-flex items-center gap-1 rounded-xl border border-[#e7e7eb] bg-white px-3 py-2 text-xs font-bold text-[#171717] hover:bg-zinc-100"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>
      </div>
    </div>
  );
}
