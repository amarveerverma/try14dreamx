"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  ShieldCheck,
  Lock,
  Globe,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Plus,
  Trash2,
  Loader2,
  X,
} from "lucide-react";

interface WorkEntry {
  company: string;
  role: string;
  startYear: string;
  endYear: string;
  isCurrent: boolean;
}

interface EduEntry {
  institution: string;
  degree: string;
  field: string;
  graduationYear: string;
}

interface ServiceApprovalSummary {
  service_code: string;
  status: string;
  active_for_bookings: boolean;
  direct_booking_enabled: boolean;
}

export default function MentorProfilePage() {
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  // Identity & Private info
  const [fullName, setFullName] = React.useState("");
  const [personalEmail, setPersonalEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [payoutMethod, setPayoutMethod] = React.useState<"upi" | "bank_transfer">("upi");
  const [upiId, setUpiId] = React.useState("");
  const [bankAccountNumber, setBankAccountNumber] = React.useState("");
  const [bankIfsc, setBankIfsc] = React.useState("");
  const [notifPrefs, setNotifPrefs] = React.useState<Record<string, boolean>>({
    booking_updates: true,
    smart_match_alerts: true,
    report_sla_reminders: true,
  });

  // Public Showcase info
  const [slug, setSlug] = React.useState("");
  const [headline, setHeadline] = React.useState("");
  const [bio, setBio] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [languages, setLanguages] = React.useState<string[]>(["English"]);
  const [langInput, setLangInput] = React.useState("");
  const [linkedinUrl, setLinkedinUrl] = React.useState("");
  const [portfolioUrl, setPortfolioUrl] = React.useState("");
  const [domains, setDomains] = React.useState<string[]>([]);
  const [domainInput, setDomainInput] = React.useState("");
  const [skills, setSkills] = React.useState<string[]>([]);
  const [skillInput, setSkillInput] = React.useState("");
  const [specialization, setSpecialization] = React.useState("");
  const [targetAudience, setTargetAudience] = React.useState<string[]>([]);
  const [audienceInput, setAudienceInput] = React.useState("");
  const [expertiseSummary, setExpertiseSummary] = React.useState("");
  const [workEntries, setWorkEntries] = React.useState<WorkEntry[]>([]);
  const [eduEntries, setEduEntries] = React.useState<EduEntry[]>([]);

  // Verification & Claims
  const [currentEmployer, setCurrentEmployer] = React.useState("");
  const [jobTitle, setJobTitle] = React.useState("");
  const [yearsOfExperience, setYearsOfExperience] = React.useState<number>(5);
  const [workEmail, setWorkEmail] = React.useState("");
  const [verificationStatus, setVerificationStatus] = React.useState<string>("pending");
  const [verifiedCompany, setVerifiedCompany] = React.useState<string>("");
  const [accountStatus, setAccountStatus] = React.useState<string>("active");
  const [isPublished, setIsPublished] = React.useState(false);
  const [serviceApprovals, setServiceApprovals] = React.useState<ServiceApprovalSummary[]>([]);
  const [activeSlotsCount, setActiveSlotsCount] = React.useState(0);

  const loadProfile = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/mentor/profile", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Unable to load mentor profile.");

      const p = json.profile || {};
      const mp = json.mentorProfile || {};

      setFullName(p.full_name || "");
      setPersonalEmail(p.email || "");
      setPhone(p.phone || "");
      setAccountStatus(mp.account_status || p.account_status || "active");
      setVerificationStatus(mp.verification_status || "pending");
      setVerifiedCompany(mp.verified_company || "");
      setCurrentEmployer(mp.current_employer || "");
      setJobTitle(mp.job_title || "");
      setYearsOfExperience(Number(mp.years_of_experience || 5));
      setWorkEmail(mp.work_email || "");

      setPayoutMethod(mp.payout_method === "bank_transfer" ? "bank_transfer" : "upi");
      setUpiId(mp.upi_id || "");
      setBankAccountNumber(mp.bank_account_number || "");
      setBankIfsc(mp.bank_ifsc || "");
      if (mp.notification_preferences) setNotifPrefs(mp.notification_preferences);

      setSlug(mp.slug || "");
      setHeadline(mp.headline || "");
      setBio(mp.bio || "");
      setLocation(mp.location || "");
      setLanguages(Array.isArray(mp.languages) && mp.languages.length > 0 ? mp.languages : ["English"]);
      setLinkedinUrl(mp.linkedin_url || p.linkedin_url || "");
      setPortfolioUrl(mp.portfolio_url || "");
      setDomains(Array.isArray(mp.domains) ? mp.domains : []);
      setSkills(Array.isArray(mp.skills) ? mp.skills : []);
      setSpecialization(mp.specialization || "");
      setTargetAudience(Array.isArray(mp.target_audience) ? mp.target_audience : []);
      setExpertiseSummary(mp.expertise_summary || "");
      setIsPublished(Boolean(mp.is_published));

      setWorkEntries(
        (json.workExperiences || []).map((w: Record<string, unknown>) => ({
          company: String(w.company_name || ""),
          role: String(w.role_title || ""),
          startYear: w.start_year ? String(w.start_year) : "",
          endYear: w.end_year ? String(w.end_year) : "",
          isCurrent: Boolean(w.is_current),
        }))
      );
      setEduEntries(
        (json.education || []).map((e: Record<string, unknown>) => ({
          institution: String(e.institution_name || ""),
          degree: String(e.degree || ""),
          field: String(e.field_of_study || ""),
          graduationYear: e.graduation_year ? String(e.graduation_year) : "",
        }))
      );
      setServiceApprovals(json.serviceApprovals || []);
      setActiveSlotsCount(Number(json.activeSlotsCount || 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load mentor profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/mentor/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          headline,
          bio,
          location,
          languages,
          linkedinUrl,
          portfolioUrl,
          domains,
          skills,
          specialization,
          targetAudience,
          expertiseSummary,
          slug,
          currentEmployer,
          jobTitle,
          yearsOfExperience: Number(yearsOfExperience),
          workEmail,
          payoutMethod,
          upiId: payoutMethod === "upi" ? upiId : undefined,
          bankAccountNumber: payoutMethod === "bank_transfer" ? bankAccountNumber : undefined,
          bankIfsc: payoutMethod === "bank_transfer" ? bankIfsc : undefined,
          notificationPreferences: notifPrefs,
          isPublished,
          workExperiences: workEntries.map((w) => ({
            company: w.company,
            role: w.role,
            startYear: w.startYear ? Number(w.startYear) : null,
            endYear: w.endYear ? Number(w.endYear) : null,
            isCurrent: w.isCurrent,
          })),
          education: eduEntries.map((ed) => ({
            institution: ed.institution,
            degree: ed.degree,
            field: ed.field,
            graduationYear: ed.graduationYear ? Number(ed.graduationYear) : null,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save profile.");

      const resetNote = json.result?.verification_reset_triggered
        ? " Claimed credentials changed — pedigree re-verification queued."
        : "";
      setSuccessMsg(`Mentor profile synced cleanly.${resetNote}`);
      await loadProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  const hasActiveService = serviceApprovals.some(
    (s) => s.status === "approved" && s.active_for_bookings && s.direct_booking_enabled
  );
  const canPublish =
    verificationStatus === "approved" &&
    accountStatus === "active" &&
    hasActiveService &&
    activeSlotsCount > 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fafafc] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-[#5145cd] animate-spin" />
          <span className="text-xs font-mono text-zinc-600">Loading Mentor Profile Editor...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fafafc] text-[#171717] py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#e7e7eb]">
          <div className="flex items-center gap-3">
            <Link
              href="/mentor"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e7e7eb] bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Mentor Console
            </Link>
            <h1 className="text-xl font-extrabold tracking-tight">Mentor Profile &amp; Settings</h1>
          </div>

          <div className="flex items-center gap-2">
            {slug && (
              <Link
                href={`/mentors/${slug}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-bold text-[#5145cd] hover:bg-indigo-100"
              >
                <span>Preview Public URL</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </header>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            {error}
          </div>
        )}
        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          {/* SECTION C: Verification & Publication Status */}
          <section className="rounded-2xl bg-white border border-[#e7e7eb] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#e7e7eb]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#5145cd]" />
                <div>
                  <h2 className="text-sm font-bold">Section C — Verification &amp; Publication Status</h2>
                  <p className="text-xs text-zinc-500">Server-controlled pedigree, services, and live marketplace visibility.</p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                  verificationStatus === "approved"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-amber-50 text-amber-800 border border-amber-200"
                }`}
              >
                Pedigree: {verificationStatus.toUpperCase()}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-[#e7e7eb] bg-[#fafafc]">
                <span className="text-zinc-500 block">1. Pedigree Status</span>
                <strong className="text-zinc-900">{verificationStatus === "approved" ? `Verified (${verifiedCompany || currentEmployer})` : verificationStatus}</strong>
              </div>
              <div className="p-3 rounded-xl border border-[#e7e7eb] bg-[#fafafc]">
                <span className="text-zinc-500 block">2. Account Standing</span>
                <strong className="text-zinc-900 uppercase">{accountStatus}</strong>
              </div>
              <div className="p-3 rounded-xl border border-[#e7e7eb] bg-[#fafafc]">
                <span className="text-zinc-500 block">3. Qualified Services</span>
                <strong className="text-zinc-900">{hasActiveService ? "Active" : "Pending qualification"}</strong>
              </div>
              <div className="p-3 rounded-xl border border-[#e7e7eb] bg-[#fafafc]">
                <span className="text-zinc-500 block">4. Active Slots</span>
                <strong className="text-zinc-900">{activeSlotsCount} active slots</strong>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-indigo-950">Public Directory Publication Toggle</p>
                <p className="text-indigo-900/80 mt-0.5">
                  {canPublish
                    ? "All 4 publication requirements are met. Toggle below to show or pause your public mentor profile."
                    : "Publication requires Approved Pedigree, Active Standing, >= 1 Qualified Active Service, and >= 1 Active Slot."}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 font-bold text-indigo-950 shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  disabled={!canPublish && !isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-4 h-4 accent-[#5145cd]"
                />
                <span>{isPublished ? "Published Live" : "Hidden / Draft"}</span>
              </label>
            </div>

            {/* Verified Claims Editing (triggers re-review if changed) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-2">
              <div>
                <label className="font-bold text-zinc-700 block mb-1">Employer Claim</label>
                <input
                  type="text"
                  value={currentEmployer}
                  onChange={(e) => setCurrentEmployer(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-700 block mb-1">Role / Title</label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-700 block mb-1">Years Exp (5+ req)</label>
                <input
                  type="number"
                  min={5}
                  value={yearsOfExperience}
                  onChange={(e) => setYearsOfExperience(Number(e.target.value) || 5)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-700 block mb-1">Corporate Email</label>
                <input
                  type="email"
                  value={workEmail}
                  onChange={(e) => setWorkEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                />
              </div>
            </div>
            <p className="text-[11px] text-amber-700">
              Security rule: Editing Employer, Role, or Corporate Email after approval automatically queues re-verification and pauses public visibility until re-approved.
            </p>
          </section>

          {/* SECTION B: Public Showcase Info */}
          <section className="rounded-2xl bg-white border border-[#e7e7eb] p-6 space-y-5 text-xs">
            <div className="flex items-center gap-2 pb-3 border-b border-[#e7e7eb]">
              <Globe className="w-5 h-5 text-[#5145cd]" />
              <div>
                <h2 className="text-sm font-bold">Section B — Public Candidate-Facing Profile</h2>
                <p className="text-xs text-zinc-500">Displayed in public mentor discovery and your `/mentors/{slug || "slug"}` profile.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-bold text-zinc-800 block mb-1">Full Display Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-800 block mb-1">Public URL Slug</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="your-name-slug"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-zinc-800 block mb-1">Headline</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Staff SWE @ Google · Distributed Systems & Architecture Mentor"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-zinc-800 block mb-1">Bio &amp; Mentorship Philosophy</label>
                <textarea
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-800 block mb-1">Location / City</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Bengaluru, India"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-800 block mb-1">Specialization</label>
                <input
                  type="text"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="Distributed Systems, High-Throughput APIs"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-800 block mb-1">LinkedIn URL</label>
                <input
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-800 block mb-1">Portfolio / Website URL</label>
                <input
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                />
              </div>
            </div>

            {/* Tag lists: Domains, Skills, Languages, Target Audience */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-100">
              {[
                {
                  label: "Expertise Domains",
                  items: domains,
                  input: domainInput,
                  setInput: setDomainInput,
                  setItems: setDomains,
                },
                {
                  label: "Skills",
                  items: skills,
                  input: skillInput,
                  setInput: setSkillInput,
                  setItems: setSkills,
                },
                {
                  label: "Languages Spoken",
                  items: languages,
                  input: langInput,
                  setInput: setLangInput,
                  setItems: setLanguages,
                },
                {
                  label: "Target Student Audience",
                  items: targetAudience,
                  input: audienceInput,
                  setInput: setAudienceInput,
                  setItems: setTargetAudience,
                },
              ].map((grp) => (
                <div key={grp.label} className="space-y-2">
                  <span className="font-bold text-zinc-800 block">{grp.label}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {grp.items.map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-100 border border-zinc-200 font-semibold"
                      >
                        {item}
                        <button
                          type="button"
                          onClick={() => grp.setItems(grp.items.filter((x) => x !== item))}
                          className="text-zinc-500 hover:text-zinc-900"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={grp.input}
                      onChange={(e) => grp.setInput(e.target.value)}
                      placeholder={`Add ${grp.label.toLowerCase()}...`}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-zinc-300"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const v = grp.input.trim();
                        if (v && !grp.items.includes(v)) grp.setItems([...grp.items, v]);
                        grp.setInput("");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Work History */}
            <div className="space-y-3 pt-3 border-t border-zinc-100">
              <div className="flex items-center justify-between">
                <span className="font-bold text-zinc-900">Work History</span>
                <button
                  type="button"
                  onClick={() =>
                    setWorkEntries([
                      ...workEntries,
                      { company: "", role: "", startYear: "2022", endYear: "", isCurrent: false },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-300 font-semibold hover:bg-zinc-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Role
                </button>
              </div>
              {workEntries.map((w, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                  <input
                    type="text"
                    placeholder="Company"
                    value={w.company}
                    onChange={(e) => {
                      const next = [...workEntries];
                      next[idx] = { ...w, company: e.target.value };
                      setWorkEntries(next);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Role Title"
                    value={w.role}
                    onChange={(e) => {
                      const next = [...workEntries];
                      next[idx] = { ...w, role: e.target.value };
                      setWorkEntries(next);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                  />
                  <input
                    type="number"
                    placeholder="Start Year"
                    value={w.startYear}
                    onChange={(e) => {
                      const next = [...workEntries];
                      next[idx] = { ...w, startYear: e.target.value };
                      setWorkEntries(next);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white font-mono"
                  />
                  <input
                    type="number"
                    placeholder="End Year"
                    disabled={w.isCurrent}
                    value={w.isCurrent ? "" : w.endYear}
                    onChange={(e) => {
                      const next = [...workEntries];
                      next[idx] = { ...w, endYear: e.target.value };
                      setWorkEntries(next);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white font-mono disabled:opacity-40"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={w.isCurrent}
                        onChange={(e) => {
                          const next = [...workEntries];
                          next[idx] = { ...w, isCurrent: e.target.checked };
                          setWorkEntries(next);
                        }}
                      />
                      Current
                    </label>
                    <button
                      type="button"
                      onClick={() => setWorkEntries(workEntries.filter((_, i) => i !== idx))}
                      className="text-rose-600 p-1 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Education */}
            <div className="space-y-3 pt-3 border-t border-zinc-100">
              <div className="flex items-center justify-between">
                <span className="font-bold text-zinc-900">Education</span>
                <button
                  type="button"
                  onClick={() =>
                    setEduEntries([
                      ...eduEntries,
                      { institution: "", degree: "", field: "", graduationYear: "" },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-300 font-semibold hover:bg-zinc-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Education
                </button>
              </div>
              {eduEntries.map((ed, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                  <input
                    type="text"
                    placeholder="Institution"
                    value={ed.institution}
                    onChange={(e) => {
                      const next = [...eduEntries];
                      next[idx] = { ...ed, institution: e.target.value };
                      setEduEntries(next);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Degree"
                    value={ed.degree}
                    onChange={(e) => {
                      const next = [...eduEntries];
                      next[idx] = { ...ed, degree: e.target.value };
                      setEduEntries(next);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Field of Study"
                    value={ed.field}
                    onChange={(e) => {
                      const next = [...eduEntries];
                      next[idx] = { ...ed, field: e.target.value };
                      setEduEntries(next);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                  />
                  <input
                    type="number"
                    placeholder="Grad Year"
                    value={ed.graduationYear}
                    onChange={(e) => {
                      const next = [...eduEntries];
                      next[idx] = { ...ed, graduationYear: e.target.value };
                      setEduEntries(next);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setEduEntries(eduEntries.filter((_, i) => i !== idx))}
                    className="text-rose-600 p-1 hover:bg-rose-50 rounded justify-self-end"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* SECTION A: Private Account & Payout Rails */}
          <section className="rounded-2xl bg-white border border-[#e7e7eb] p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#e7e7eb]">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-emerald-700" />
                <div>
                  <h2 className="text-sm font-bold">Section A — Private Identity &amp; Payout Details</h2>
                  <p className="text-xs text-zinc-500">Never exposed on public mentor directories or student pages.</p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                PRIVATE ONLY
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-bold text-zinc-800 block mb-1">Personal Login Email (Private)</label>
                <input
                  type="email"
                  disabled
                  value={personalEmail}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-100 text-zinc-500 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-800 block mb-1">Personal Phone (Private)</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-800 block mb-1">Payout Rail</label>
                <select
                  value={payoutMethod}
                  onChange={(e) =>
                    setPayoutMethod(e.target.value === "bank_transfer" ? "bank_transfer" : "upi")
                  }
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                >
                  <option value="upi">UPI ID (Instant Nodal Settlement)</option>
                  <option value="bank_transfer">Bank Account + IFSC (NEFT/IMPS)</option>
                </select>
              </div>
              {payoutMethod === "upi" ? (
                <div>
                  <label className="font-bold text-zinc-800 block mb-1">Private UPI ID</label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="name@okicici"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white font-mono"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="font-bold text-zinc-800 block mb-1">Private Bank Account Number</label>
                    <input
                      type="text"
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-zinc-800 block mb-1">Bank IFSC Code</label>
                    <input
                      type="text"
                      value={bankIfsc}
                      onChange={(e) => setBankIfsc(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white font-mono uppercase"
                    />
                  </div>
                </>
              )}
            </div>
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#5145cd] hover:bg-[#4035b3] text-white font-bold text-xs shadow-sm cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? "Saving Mentor Profile..." : "Save Mentor Profile Changes"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
