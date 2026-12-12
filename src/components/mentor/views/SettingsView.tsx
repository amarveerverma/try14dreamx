"use client";

import * as React from "react";
import Link from "next/link";
import {
  User,
  Shield,
  ExternalLink,
  Copy,
  Check,
  Download,
  Sparkles,
  Scale,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { PasswordChangeCard } from "@/components/auth/PasswordChangeCard";

export interface SettingsViewProps {
  mentorProfile?: {
    full_name?: string;
    display_name?: string;
    displayName?: string;
    slug?: string;
    headline?: string;
    company?: string;
    verifiedCompany?: string;
    role?: string;
    currentRoleLabel?: string;
    tier?: string;
    employment_type?: string;
    employmentType?: string;
    bio?: string;
    linkedin_url?: string;
    github_url?: string;
    workEmail?: string;
    upi_id?: string;
    notification_preferences?: Record<string, boolean>;
  };
  onToast?: (message: string, tone?: "success" | "warning" | "danger" | "info") => void;
}

function TogglePill({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors cursor-pointer ${
        checked
          ? "bg-[#5145CD] border-[#5145CD]"
          : "bg-zinc-200 border-zinc-300"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow-2xs transition-transform mt-[1px] ${
          checked ? "translate-x-[17px]" : "translate-x-[1px]"
        }`}
      />
    </button>
  );
}

export function SettingsView({ mentorProfile, onToast }: SettingsViewProps) {
  const { user } = useAuth();
  const [copied, setCopied] = React.useState(false);
  const [saveSuccess, setSaveSuccess] = React.useState(false);
  const [isSavingProfile, setIsSavingProfile] = React.useState(false);

  const [dispatchNotify, setDispatchNotify] = React.useState(
    mentorProfile?.notification_preferences?.smart_match_alerts ?? true
  );
  const [bookingNotify, setBookingNotify] = React.useState(
    mentorProfile?.notification_preferences?.booking_updates ?? true
  );
  const [slaNotify, setSlaNotify] = React.useState(
    mentorProfile?.notification_preferences?.report_sla_reminders ?? true
  );
  const [payoutNotify, setPayoutNotify] = React.useState(
    mentorProfile?.notification_preferences?.payout_updates ?? true
  );

  const [headline, setHeadline] = React.useState(
    mentorProfile?.headline || "Senior Engineering Mentor · System Architecture & Leadership"
  );
  const [bio, setBio] = React.useState(
    mentorProfile?.bio ||
      "Senior tech practitioner evaluating candidates with objective rubric criteria. Focused on system design, clean coding architecture, and offer negotiation."
  );

  React.useEffect(() => {
    if (mentorProfile?.headline) setHeadline(mentorProfile.headline);
    if (mentorProfile?.bio) setBio(mentorProfile.bio);
  }, [mentorProfile?.headline, mentorProfile?.bio]);

  const rawName =
    mentorProfile?.displayName ||
    mentorProfile?.display_name ||
    mentorProfile?.full_name ||
    user?.name ||
    "mentor";

  const profileSlug =
    mentorProfile?.slug ||
    rawName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const publicUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/mentors/${profileSlug}`
      : `https://try14dreamx.vercel.app/mentors/${profileSlug}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    onToast?.("Public profile URL copied to clipboard", "success");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);

    try {
      const res = await fetch("/api/mentor/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headline: headline.trim(),
          bio: bio.trim(),
          notificationPreferences: {
            smart_match_alerts: dispatchNotify,
            booking_updates: bookingNotify,
            report_sla_reminders: slaNotify,
            payout_updates: payoutNotify,
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Could not sync profile update to database.");
      }
      setSaveSuccess(true);
      onToast?.("Profile and notification preferences saved successfully", "success");
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      onToast?.(
        err instanceof Error ? err.message : "Failed to sync profile update to database.",
        "danger"
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleExportData = () => {
    const payload = {
      profile: mentorProfile,
      exportedAt: new Date().toISOString(),
      statutoryCompliance: "Digital Personal Data Protection (DPDP) Act 2023 - Section 6 & 11",
      platform: "DreamX Technologies Pvt. Ltd.",
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dreamx-mentor-archive-${profileSlug}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.("DPDP personal data archive downloaded", "info");
  };

  return (
    <div className="space-y-5">
      {/* 1. Compact Header Row (Stitch 14_settings) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight">
            Mentor Account Settings &amp; Security
          </h1>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#16834A]">
            ✓ DPDP Compliant
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="hidden xl:inline-flex items-center rounded-xl border border-[#E7E7EB] bg-white px-3 py-2 font-mono text-xs text-[#52525B]">
            Slug: /mentors/{profileSlug}
          </span>
          <Link
            href="/mentor/profile"
            className="tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] text-xs font-bold text-[#3828B5] hover:bg-[#E0E7FF] transition"
          >
            <span>Open Full Profile Editor</span>
          </Link>
          <button
            type="button"
            onClick={handleCopyLink}
            className="tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F7F7F8] border border-[#E7E7EB] text-xs font-semibold text-[#18181B] transition cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#16834A]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#73737C]" />
            )}
            <span>{copied ? "Copied" : "Copy Public Link"}</span>
          </button>
          <a
            href={`/mentors/${profileSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5145CD] hover:bg-[#3828B5] text-xs font-bold text-white transition cursor-pointer"
          >
            <span>Preview</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* 2. 12-Col Bento Split: Left (Public Profile + Security, 7) | Right (Notifications + DPDP, 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols */}
        <div className="lg:col-span-7 space-y-5">
          {/* Public Candidate View */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#18181B]">
                  Public Candidate View
                </h2>
                <p className="text-xs text-[#73737C]">
                  Visible to candidates on your DreamX mentor profile and Smart Match cards.
                </p>
              </div>
              <User className="h-4 w-4 text-[#5145CD] shrink-0" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
                Professional Headline
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g. Staff SWE @ Razorpay · Distributed Systems"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] text-[#18181B] text-xs focus:bg-white focus:outline-none focus:border-[#5145CD]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
                Personal Bio &amp; Mentorship Philosophy
              </label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Summarize your technical depth, interview standards, and what candidates can expect during sessions."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] text-[#18181B] text-xs focus:bg-white focus:outline-none focus:border-[#5145CD] leading-relaxed"
              />
            </div>

            {mentorProfile?.upi_id && (
              <div>
                <label className="block text-xs font-semibold text-[#18181B] mb-1.5">
                  Razorpay Payout UPI ID
                </label>
                <div className="flex items-center justify-between rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] px-3.5 py-2 text-xs font-mono text-[#18181B]">
                  <span>{mentorProfile.upi_id}</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-sans text-[10px] font-bold text-[#16834A]">
                    Verified ✓
                  </span>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="tactile inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#5145CD] hover:bg-[#3828B5] text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isSavingProfile ? "Saving..." : saveSuccess ? "Saved!" : "Save Profile Changes"}
                </span>
              </button>
            </div>
          </form>

          {/* Account Security & Password Management */}
          <PasswordChangeCard onSuccessToast={(msg) => onToast?.(msg, "success")} />
        </div>

        {/* Right 5 Cols */}
        <div className="lg:col-span-5 space-y-5">
          {/* Notification Channels & Moonlighting Shield */}
          <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#18181B]">
                Notification Channels &amp; Moonlighting Shield
              </h2>
              <Shield className="h-4 w-4 text-[#5145CD] shrink-0" />
            </div>

            <div className="p-3.5 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-xs space-y-1">
              <div className="font-bold text-[#3828B5]">
                Privacy &amp; Moonlighting Protection (PRD §9.3)
              </div>
              <p className="text-[11px] text-[#52525B] leading-relaxed">
                DreamX never sends booking confirmations, calendar invites, or payout statements to your corporate employer email.
              </p>
            </div>

            <div className="space-y-3 pt-1">
              {[
                {
                  label: "Smart Match Wave 1 Dispatch Alerts",
                  sub: "Instant push alerts for priority wave matches",
                  checked: dispatchNotify,
                  toggle: () => setDispatchNotify((v) => !v),
                },
                {
                  label: "Booking Confirmations & Reschedules",
                  sub: "Sent exclusively to your personal account & SMS",
                  checked: bookingNotify,
                  toggle: () => setBookingNotify((v) => !v),
                },
                {
                  label: "48-Hour Report SLA Reminders",
                  sub: "Alerts at 24h and 6h before SLA expiry",
                  checked: slaNotify,
                  toggle: () => setSlaNotify((v) => !v),
                },
                {
                  label: "Razorpay Nodal Escrow Settlement Advice",
                  sub: "UTR & TDS summary on every payout cycle",
                  checked: payoutNotify,
                  toggle: () => setPayoutNotify((v) => !v),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 py-1"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#18181B]">{item.label}</div>
                    <div className="text-[11px] text-[#73737C]">{item.sub}</div>
                  </div>
                  <TogglePill
                    checked={item.checked}
                    onChange={item.toggle}
                    label={item.label}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Statutory Data Rights (DPDP Act 2023) */}
          <div className="rounded-2xl bg-white border border-[#E7E7EB] p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#18181B]">
                  Statutory Data Rights (DPDP Act 2023)
                </h2>
                <p className="text-xs text-[#73737C]">
                  Exercise your rights as a Data Principal under Indian law.
                </p>
              </div>
              <Scale className="h-4 w-4 text-[#16834A] shrink-0" />
            </div>

            <div className="space-y-2.5">
              <div className="rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#18181B]">
                    Right to Data Portability
                  </div>
                  <div className="text-[11px] text-[#73737C]">
                    Download profile, session logs &amp; payout ledger
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleExportData}
                  className="tactile shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-[#E7E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#EEF2FF] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Data JSON</span>
                </button>
              </div>

              <div className="rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#18181B]">
                    Account Erasure Request
                  </div>
                  <div className="text-[11px] text-[#73737C]">
                    Subject to 7-year statutory TDS retention
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onToast?.(
                      "Contact compliance@dreamx.in to initiate statutory account erasure.",
                      "warning"
                    )
                  }
                  className="tactile shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-mono text-[11px] font-bold text-[#BA1A1A] hover:bg-rose-100 cursor-pointer"
                >
                  compliance@dreamx.in
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
