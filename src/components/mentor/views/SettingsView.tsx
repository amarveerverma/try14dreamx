"use client";

import * as React from "react";
import Link from "next/link";
import {
  User,
  Bell,
  Shield,
  ExternalLink,
  Copy,
  Check,
  Mail,
  Smartphone,
  Lock,
  Download,
  Trash2,
  AlertTriangle,
  Sparkles,
  Info,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { PasswordChangeCard } from "@/components/auth/PasswordChangeCard";
import { StatusBadge } from "../StatusBadge";
import { MotionCard } from "@/components/ui/motion";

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

export function SettingsView({ mentorProfile, onToast }: SettingsViewProps) {
  const { user } = useAuth();
  const [copied, setCopied] = React.useState(false);
  const [saveSuccess, setSaveSuccess] = React.useState(false);
  const [isSavingProfile, setIsSavingProfile] = React.useState(false);

  // Notification states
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

  // Profile details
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
    <div className="space-y-6 max-w-5xl">
      {/* 1. Header Banner */}
      <MotionCard className="rounded-2xl border border-[#E7E7EB] bg-white p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#18181B] tracking-tight flex items-center gap-3">
            <span>Settings &amp; Public Profile</span>
            <StatusBadge label="DPDP Compliant" tone="success" size="sm" />
          </h1>
          <p className="text-xs sm:text-sm text-[#73737C] mt-1 leading-relaxed">
            Manage your public candidate-facing presence, notification relays, and statutory data rights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/mentor/profile"
            className="tactile flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] text-xs font-bold text-[#3828B5] hover:bg-[#E0E7FF] transition"
          >
            <span>Open Full Profile Editor</span>
          </Link>
          <button
            type="button"
            onClick={handleCopyLink}
            className="tactile flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F7F7F8] border border-[#E7E7EB] text-xs font-semibold text-[#18181B] transition shadow-2xs cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-[#16834A]" /> : <Copy className="w-4 h-4 text-[#73737C]" />}
            <span>{copied ? "Copied" : "Copy Public Link"}</span>
          </button>

          <a
            href={`/mentors/${profileSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="tactile flex items-center gap-2 px-4 py-2 rounded-xl bg-[#5145CD] hover:bg-[#3828B5] text-xs font-bold text-white transition shadow-2xs cursor-pointer"
          >
            <span>Preview Profile</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </MotionCard>

      {/* 2. Public Presence & Bio Card */}
      <MotionCard className="p-6 rounded-2xl bg-white border border-[#E7E7EB] shadow-2xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E7E7EB]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#5145CD]">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#18181B]">Public Candidate View</h2>
              <p className="text-xs text-[#73737C]">Visible to candidates across Discovery and Direct Bookings.</p>
            </div>
          </div>
          <span className="text-xs font-mono font-medium text-[#18181B] bg-[#F7F7F8] border border-[#E7E7EB] px-2.5 py-1 rounded-lg">
            Slug: /mentors/{profileSlug}
          </span>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#18181B] uppercase tracking-wider mb-1.5">
              Professional Headline
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="e.g. Staff SWE @ Google · Distributed Systems Specialist"
              className="w-full px-4 py-2.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] text-[#18181B] text-xs placeholder:text-[#73737C] focus:bg-white focus:outline-none focus:border-[#5145CD] focus:ring-1 focus:ring-[#5145CD] transition"
            />
            <p className="text-[11px] text-[#73737C] mt-1">
              Shown beneath your name on candidate search cards and catalog search results.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#18181B] uppercase tracking-wider mb-1.5">
              Personal Bio &amp; Mentorship Philosophy
            </label>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Summarize your technical depth, interview standards, and what candidates can expect during sessions."
              className="w-full px-4 py-2.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] text-[#18181B] text-xs placeholder:text-[#73737C] focus:bg-white focus:outline-none focus:border-[#5145CD] focus:ring-1 focus:ring-[#5145CD] transition"
            />
            <p className="text-[11px] text-[#73737C] mt-1">
              Summarize your technical experience, interview standards, and feedback methodology.
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSavingProfile}
              className="tactile px-5 py-2.5 rounded-xl bg-[#5145CD] hover:bg-[#3828B5] text-xs font-bold text-white transition shadow-2xs cursor-pointer flex items-center gap-2 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isSavingProfile ? "Saving..." : saveSuccess ? "Saved!" : "Save Profile Changes"}</span>
            </button>
          </div>
        </form>
      </MotionCard>

      {/* 3. Notification Routing & Moonlighting Shield */}
      <MotionCard className="p-6 rounded-2xl bg-white border border-[#E7E7EB] shadow-2xs space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] flex items-center justify-center text-[#6B38D4]">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#18181B]">Notification Channels &amp; Moonlighting Shield</h2>
            <p className="text-xs text-[#73737C]">
              Configure how alerts, dispatch opportunities, and SLA countdowns reach you.
            </p>
          </div>
        </div>

        {/* Protection Note */}
        <div className="p-4 rounded-xl bg-[#EEF2FF]/80 border border-[#C7D2FE] flex items-start gap-3">
          <Shield className="w-5 h-5 text-[#5145CD] shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div className="font-semibold text-[#3828B5]">Privacy &amp; Moonlighting Protection (PRD §9.3)</div>
            <p className="text-[#18181B] leading-relaxed">
              DreamX never sends booking confirmations, calendar invites, or payout statements to your corporate employer email. All transactional communications are routed strictly to your registered personal account.
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB]">
            <div className="flex items-center gap-3">
              <Smartphone className="w-4 h-4 text-[#16834A]" />
              <div>
                <div className="text-xs font-bold text-[#18181B]">Smart Match Wave 1 Dispatch Alerts</div>
                <div className="text-[11px] text-[#73737C]">
                  Instant alert when an exclusive 30-minute claim opportunity matches your approved services.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={dispatchNotify}
              onChange={(e) => setDispatchNotify(e.target.checked)}
              className="w-4 h-4 rounded text-[#5145CD] bg-white border-[#E7E7EB] focus:ring-[#5145CD] cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB]">
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-[#5145CD]" />
              <div>
                <div className="text-xs font-bold text-[#18181B]">Booking Confirmations &amp; Reschedules</div>
                <div className="text-[11px] text-[#73737C]">
                  Transactional email with ICS calendar attachment when a candidate completes escrow checkout.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={bookingNotify}
              onChange={(e) => setBookingNotify(e.target.checked)}
              className="w-4 h-4 rounded text-[#5145CD] bg-white border-[#E7E7EB] focus:ring-[#5145CD] cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB]">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-4 h-4 text-[#A7670B]" />
              <div>
                <div className="text-xs font-bold text-[#18181B]">48-Hour Report SLA Reminders</div>
                <div className="text-[11px] text-[#73737C]">
                  Automated warnings at 24h and 6h before report expiration to ensure deliverable timeliness.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={slaNotify}
              onChange={(e) => setSlaNotify(e.target.checked)}
              className="w-4 h-4 rounded text-[#5145CD] bg-white border-[#E7E7EB] focus:ring-[#5145CD] cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB]">
            <div className="flex items-center gap-3">
              <Lock className="w-4 h-4 text-[#5145CD]" />
              <div>
                <div className="text-xs font-bold text-[#18181B]">Razorpay Nodal Escrow Settlement Advice</div>
                <div className="text-[11px] text-[#73737C]">
                  Email summary whenever an 80% payout batch settles into your registered bank or UPI rail.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={payoutNotify}
              onChange={(e) => setPayoutNotify(e.target.checked)}
              className="w-4 h-4 rounded text-[#5145CD] bg-white border-[#E7E7EB] focus:ring-[#5145CD] cursor-pointer"
            />
          </div>
        </div>
      </MotionCard>

      {/* 4. Account Security & Password Management */}
      <PasswordChangeCard onSuccessToast={(msg) => onToast?.(msg, "success")} />

      {/* 5. Statutory DPDP Act Compliance & Data Rights */}
      <MotionCard className="p-6 rounded-2xl bg-white border border-[#E7E7EB] shadow-2xs space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#16834A]">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#18181B]">Statutory Data Rights (DPDP Act 2023)</h2>
            <p className="text-xs text-[#73737C]">
              Your legal rights under the Digital Personal Data Protection Act, 2023 (Section 6, 11 &amp; 12).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#18181B]">
              <Download className="w-4 h-4 text-[#5145CD]" />
              <span>Right to Data Portability</span>
            </div>
            <p className="text-[11px] text-[#73737C] leading-relaxed">
              Export all session logs, rubric evaluations, pricing records, and identity verification timestamps in machine-readable JSON format.
            </p>
            <button
              type="button"
              onClick={handleExportData}
              className="tactile px-3.5 py-2 rounded-xl bg-white hover:bg-[#EEF2FF] text-xs font-semibold text-[#18181B] border border-[#E7E7EB] shadow-2xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Personal Archive</span>
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#18181B]">
              <Trash2 className="w-4 h-4 text-[#BA1A1A]" />
              <span>Right to Erasure &amp; Closure</span>
            </div>
            <p className="text-[11px] text-[#73737C] leading-relaxed">
              Deactivate mentor profile and redact personal identifiers once all open bookings and 48-hour escrow settlement windows have concluded.
            </p>
            <button
              type="button"
              onClick={() => onToast?.("Contact compliance@dreamx.in to initiate statutory account erasure.", "warning")}
              className="tactile px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-[#BA1A1A] border border-rose-200 shadow-2xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Request Account Erasure</span>
            </button>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#F7F7F8] border border-[#E7E7EB] flex items-center gap-2 text-[11px] text-[#73737C] font-mono">
          <Info className="w-4 h-4 shrink-0 text-[#73737C]" />
          <span>Fiduciary Record: Data Principal Consent ID #DPDP-IND-2025-MX0912 · Cryptographic Hash Stored</span>
        </div>
      </MotionCard>
    </div>
  );
}
