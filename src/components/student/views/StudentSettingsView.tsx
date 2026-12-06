"use client";

import * as React from "react";
import {
  User,
  ShieldCheck,
  CheckCircle2,
  Save,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  UploadCloud,
  Trash2,
  ExternalLink,
  Loader2,
  GraduationCap,
  Target,
  Sparkles,
  Plus,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { StudentModal } from "../ui/StudentModal";
import { StudentProfileData, CandidateSegment } from "../types";

export interface StudentSettingsViewProps {
  profile: StudentProfileData;
  onSaveProfile: (updatedProfile: StudentProfileData) => Promise<boolean> | void;
  onOpenOnboarding: () => void;
  onPrivacyRequest: (requestType: string) => Promise<void> | void;
  onResumeUpdated?: (resumeUrl: string | null, resumeFileName: string | null) => void;
}

const DEFAULT_CAREER_GOALS = [
  "Crack Product Tech Interviews",
  "Build Production System Design Depth",
  "Optimize Resume for Top ATS Screening",
  "Switch from Service to Product Companies",
  "Prepare for Senior / Staff Engineering Loop",
  "Master AI / ML Applied Engineering",
];

export function StudentSettingsView({
  profile,
  onSaveProfile,
  onOpenOnboarding,
  onPrivacyRequest,
  onResumeUpdated,
}: StudentSettingsViewProps) {
  const [formState, setFormState] = React.useState<StudentProfileData>(profile);
  const [newGoalInput, setNewGoalInput] = React.useState("");
  const [newSkillInput, setNewSkillInput] = React.useState("");
  const [newInterestInput, setNewInterestInput] = React.useState("");

  const [isSavingProfile, setIsSavingProfile] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = React.useState(false);

  const [uploadingResume, setUploadingResume] = React.useState(false);
  const [resumeError, setResumeError] = React.useState<string | null>(null);
  const [signedResumeUrl, setSignedResumeUrl] = React.useState<string | null>(null);

  const [showPrivacyModal, setShowPrivacyModal] = React.useState(false);
  const [privacyRequestType, setPrivacyRequestType] = React.useState(
    "Download Readiness & Booking Data Export"
  );

  // Password Update State
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = React.useState(false);
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = React.useState(false);

  const supabase = React.useMemo(() => createClient(), []);

  React.useEffect(() => {
    setFormState({
      ...profile,
      linkedinUrl: profile.linkedinUrl || profile.linkedInUrl || "",
    });
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSavedSuccess(false);
    setIsSavingProfile(true);
    try {
      const ok = await onSaveProfile({
        ...formState,
        linkedInUrl: formState.linkedinUrl,
      });
      if (ok !== false) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3500);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleResumeUpload = async (file: File) => {
    setResumeError(null);
    setUploadingResume(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/student/resume", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Resume upload failed.");
      setFormState((p) => ({
        ...p,
        resumeUrl: json.resumeUrl,
        resumeFileName: json.resumeFileName,
        resumeUploadedAt: "Just now",
      }));
      if (json.signedUrl) setSignedResumeUrl(json.signedUrl);
      onResumeUpdated?.(json.resumeUrl, json.resumeFileName);
    } catch (err) {
      setResumeError(err instanceof Error ? err.message : "Resume upload failed.");
    } finally {
      setUploadingResume(false);
    }
  };

  const handleOpenResume = async () => {
    setResumeError(null);
    try {
      const res = await fetch("/api/student/resume", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.signedUrl) {
        throw new Error(json.error || "Could not open resume.");
      }
      setSignedResumeUrl(json.signedUrl);
      window.open(json.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setResumeError(err instanceof Error ? err.message : "Could not open resume.");
    }
  };

  const handleRemoveResume = async () => {
    setResumeError(null);
    setUploadingResume(true);
    try {
      const res = await fetch("/api/student/resume", { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "Failed to remove resume.");
      }
      setFormState((p) => ({
        ...p,
        resumeUrl: null,
        resumeFileName: null,
        resumeUploadedAt: null,
      }));
      setSignedResumeUrl(null);
      onResumeUpdated?.(null, null);
    } catch (err) {
      setResumeError(err instanceof Error ? err.message : "Could not delete resume.");
    } finally {
      setUploadingResume(false);
    }
  };

  const addTag = (field: "careerGoals" | "skills" | "interests", val: string, clear: () => void) => {
    const cleaned = val.trim();
    if (!cleaned) return;
    setFormState((prev) => {
      const list = prev[field] || [];
      if (list.includes(cleaned)) return prev;
      return { ...prev, [field]: [...list, cleaned] };
    });
    clear();
  };

  const removeTag = (field: "careerGoals" | "skills" | "interests", val: string) => {
    setFormState((prev) => ({
      ...prev,
      [field]: (prev[field] || []).filter((item) => item !== val),
    }));
  };

  const handleUpdatePassword = async () => {
    setPasswordError(null);
    setPasswordSuccess(false);

    if (newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPasswordError(error.message || "Failed to update password.");
      } else {
        setPasswordSuccess(true);
        setNewPassword("");
        setConfirmPassword("");
        setTimeout(() => setPasswordSuccess(false), 4000);
      }
    } catch {
      setPasswordError("Network error while updating password.");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const edu = formState.education || {};

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="rounded-2xl border border-white/80 bg-white/94 backdrop-blur-md p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">
            Student Profile, Artifacts &amp; Privacy Settings
          </h1>
          <p className="mt-1 text-sm text-zinc-600 max-w-3xl">
            Every detail from your 10-step onboarding syncs here automatically. Edit personal info,
            education, career goals, skills, private resume, and DPDP privacy settings anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenOnboarding}
          className="shrink-0 rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-2.5 text-xs font-semibold text-[#4035b3] hover:bg-indigo-100 cursor-pointer"
        >
          Review Onboarding Profile
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Personal, Education, Stage, Target Role, Goals, Skills & Interests */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Personal & Career Stage */}
          <section className="rounded-2xl border border-white/80 bg-white/94 backdrop-blur-md p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-zinc-900 flex items-center gap-2 border-b border-zinc-200/80 pb-3">
              <User className="h-4 w-4 text-[#5145cd]" />
              Personal &amp; Career Direction
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="st-fname" className="block text-xs font-semibold text-zinc-800">
                  First Name *
                </label>
                <input
                  id="st-fname"
                  type="text"
                  required
                  value={formState.firstName}
                  onChange={(e) => setFormState({ ...formState, firstName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#5145cd]"
                />
              </div>
              <div>
                <label htmlFor="st-lname" className="block text-xs font-semibold text-zinc-800">
                  Last Name
                </label>
                <input
                  id="st-lname"
                  type="text"
                  value={formState.lastName}
                  onChange={(e) => setFormState({ ...formState, lastName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#5145cd]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="st-email" className="block text-xs font-semibold text-zinc-800">
                  Account Email
                </label>
                <input
                  id="st-email"
                  type="email"
                  disabled
                  value={formState.email}
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-100 px-3.5 py-2 text-sm text-zinc-500 cursor-not-allowed"
                />
              </div>
              <div>
                <label htmlFor="st-phone" className="block text-xs font-semibold text-zinc-800">
                  Phone Number
                </label>
                <input
                  id="st-phone"
                  type="tel"
                  value={formState.phone || ""}
                  onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="st-location" className="block text-xs font-semibold text-zinc-800">
                  Location
                </label>
                <input
                  id="st-location"
                  type="text"
                  value={formState.location || ""}
                  onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                  placeholder="e.g. Bengaluru, India"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="st-college" className="block text-xs font-semibold text-zinc-800">
                  College / Current Organization
                </label>
                <input
                  id="st-college"
                  type="text"
                  value={formState.collegeOrCompany || ""}
                  onChange={(e) =>
                    setFormState({ ...formState, collegeOrCompany: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="st-segment" className="block text-xs font-semibold text-zinc-800">
                  Career Stage
                </label>
                <select
                  id="st-segment"
                  value={formState.segment}
                  onChange={(e) =>
                    setFormState({ ...formState, segment: e.target.value as CandidateSegment })
                  }
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900"
                >
                  <option value="Student">Student</option>
                  <option value="Fresh graduate">Fresh graduate</option>
                  <option value="Early-career professional">Early-career professional</option>
                  <option value="Career switcher">Career switcher</option>
                </select>
              </div>
              <div>
                <label htmlFor="st-domain" className="block text-xs font-semibold text-zinc-800">
                  Target Domain
                </label>
                <input
                  id="st-domain"
                  type="text"
                  value={formState.targetDomain}
                  onChange={(e) => setFormState({ ...formState, targetDomain: e.target.value })}
                  placeholder="Backend & Distributed Systems"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="st-role" className="block text-xs font-semibold text-zinc-800">
                  Target Role *
                </label>
                <input
                  id="st-role"
                  type="text"
                  required
                  value={formState.targetRole}
                  onChange={(e) => setFormState({ ...formState, targetRole: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="st-ctc" className="block text-xs font-semibold text-zinc-800">
                  Target CTC (₹ LPA)
                </label>
                <input
                  id="st-ctc"
                  type="number"
                  value={formState.targetCtcLakhs ?? ""}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      targetCtcLakhs: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  placeholder="32"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="st-challenge" className="block text-xs font-semibold text-zinc-800">
                Primary Career Challenge / Session Focus
              </label>
              <textarea
                id="st-challenge"
                rows={2}
                value={formState.primaryChallenge}
                onChange={(e) =>
                  setFormState({ ...formState, primaryChallenge: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm"
              />
            </div>
          </section>

          {/* 2. Education */}
          <section className="rounded-2xl border border-white/80 bg-white/94 backdrop-blur-md p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-zinc-900 flex items-center gap-2 border-b border-zinc-200/80 pb-3">
              <GraduationCap className="h-4 w-4 text-[#5145cd]" />
              Education Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-semibold text-zinc-800">Degree</label>
                <input
                  type="text"
                  value={edu.degree || ""}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      education: { ...edu, degree: e.target.value },
                    })
                  }
                  placeholder="e.g. B.Tech"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-semibold text-zinc-800">Institution</label>
                <input
                  type="text"
                  value={edu.institution || ""}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      education: { ...edu, institution: e.target.value },
                    })
                  }
                  placeholder="e.g. IIIT Hyderabad"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-semibold text-zinc-800">Field of Study</label>
                <input
                  type="text"
                  value={edu.fieldOfStudy || ""}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      education: { ...edu, fieldOfStudy: e.target.value },
                    })
                  }
                  placeholder="Computer Science"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-semibold text-zinc-800">Graduation Year</label>
                <input
                  type="text"
                  value={edu.graduationYear || ""}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      education: { ...edu, graduationYear: e.target.value },
                    })
                  }
                  placeholder="2025"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
          </section>

          {/* 3. Goals, Skills & Interests */}
          <section className="rounded-2xl border border-white/80 bg-white/94 backdrop-blur-md p-5 sm:p-6 shadow-xs space-y-5 text-xs">
            <h2 className="text-base font-semibold text-zinc-900 flex items-center gap-2 border-b border-zinc-200/80 pb-3">
              <Target className="h-4 w-4 text-[#5145cd]" />
              Career Goals, Skills &amp; Interests
            </h2>

            {/* Career Goals */}
            <div className="space-y-2">
              <span className="font-semibold text-zinc-800 block">Career Goals</span>
              <div className="flex flex-wrap gap-1.5">
                {Array.from(new Set([...(formState.careerGoals || []), ...DEFAULT_CAREER_GOALS])).map(
                  (goal) => {
                    const active = (formState.careerGoals || []).includes(goal);
                    return (
                      <button
                        key={goal}
                        type="button"
                        onClick={() =>
                          active
                            ? removeTag("careerGoals", goal)
                            : addTag("careerGoals", goal, () => {})
                        }
                        className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                          active
                            ? "bg-[#5145cd] text-white border-[#5145cd]"
                            : "bg-zinc-50 text-zinc-700 border-zinc-200"
                        }`}
                      >
                        {active ? `✓ ${goal}` : `+ ${goal}`}
                      </button>
                    );
                  }
                )}
              </div>
              <div className="flex gap-2 max-w-sm">
                <input
                  type="text"
                  value={newGoalInput}
                  onChange={(e) => setNewGoalInput(e.target.value)}
                  placeholder="Add custom goal..."
                  className="flex-1 rounded-lg border border-zinc-300 px-3 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => addTag("careerGoals", newGoalInput, () => setNewGoalInput(""))}
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 text-white px-3 py-1.5 font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            {/* Skills */}
            <div className="space-y-2 pt-2 border-t border-zinc-100">
              <span className="font-semibold text-zinc-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#5145cd]" /> Skills
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(formState.skills || []).map((sk) => (
                  <span
                    key={sk}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 border border-indigo-200 px-2.5 py-1 font-semibold text-indigo-900"
                  >
                    {sk}
                    <button
                      type="button"
                      onClick={() => removeTag("skills", sk)}
                      aria-label={`Remove ${sk}`}
                      className="text-indigo-600 hover:text-indigo-900 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {(formState.skills || []).length === 0 && (
                  <span className="text-zinc-500">No skills added yet.</span>
                )}
              </div>
              <div className="flex gap-2 max-w-sm">
                <input
                  type="text"
                  value={newSkillInput}
                  onChange={(e) => setNewSkillInput(e.target.value)}
                  placeholder="Add skill (e.g. TypeScript, System Design)..."
                  className="flex-1 rounded-lg border border-zinc-300 px-3 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => addTag("skills", newSkillInput, () => setNewSkillInput(""))}
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 text-white px-3 py-1.5 font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            {/* Interests */}
            <div className="space-y-2 pt-2 border-t border-zinc-100">
              <span className="font-semibold text-zinc-800 block">Interests</span>
              <div className="flex flex-wrap gap-1.5">
                {(formState.interests || []).map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 border border-zinc-200 px-2.5 py-1 font-semibold text-zinc-800"
                  >
                    {item}
                    <button
                      type="button"
                      onClick={() => removeTag("interests", item)}
                      aria-label={`Remove ${item}`}
                      className="text-zinc-500 hover:text-zinc-900 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {(formState.interests || []).length === 0 && (
                  <span className="text-zinc-500">No interests added yet.</span>
                )}
              </div>
              <div className="flex gap-2 max-w-sm">
                <input
                  type="text"
                  value={newInterestInput}
                  onChange={(e) => setNewInterestInput(e.target.value)}
                  placeholder="Add interest (e.g. Distributed APIs)..."
                  className="flex-1 rounded-lg border border-zinc-300 px-3 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => addTag("interests", newInterestInput, () => setNewInterestInput(""))}
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 text-white px-3 py-1.5 font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            {saveError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145cd] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#4035b3] transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSavingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {isSavingProfile ? "Saving Profile..." : "Save Profile Changes"}
              </button>
              {savedSuccess && (
                <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="h-4 w-4" />
                  Saved &amp; synced to database
                </span>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Private Documents, Notifications, Privacy & Security */}
        <div className="lg:col-span-5 space-y-6">
          {/* Private Documents Card */}
          <section className="rounded-2xl border border-white/80 bg-white/94 backdrop-blur-md p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-zinc-900 flex items-center gap-2 border-b border-zinc-200/80 pb-3">
              <Lock className="h-4 w-4 text-[#5145cd]" />
              Career Evidence &amp; Private Resume
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <span className="text-xs font-semibold text-zinc-800 block mb-1">
                  Private Resume (PDF / DOC / DOCX)
                </span>
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-zinc-900">
                        {formState.resumeFileName ?? "No resume uploaded"}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {formState.resumeUrl ? "Stored securely in private bucket" : "Upload once for direct reuse in bookings"}
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded shrink-0">
                      Private Storage
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5145cd] text-white font-semibold cursor-pointer hover:bg-[#4035b3]">
                      {uploadingResume ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                      <span>{formState.resumeUrl ? "Replace PDF" : "Upload Resume"}</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleResumeUpload(f);
                        }}
                      />
                    </label>
                    {formState.resumeUrl && (
                      <>
                        <button
                          type="button"
                          onClick={handleOpenResume}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-300 bg-white text-zinc-800 font-semibold hover:bg-zinc-50 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> View
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveResume}
                          disabled={uploadingResume}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      </>
                    )}
                  </div>
                  {signedResumeUrl && (
                    <p className="text-[11px] text-emerald-700">Short-lived signed preview ready.</p>
                  )}
                  {resumeError && (
                    <p className="text-[11px] font-semibold text-rose-600">{resumeError}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="st-linkedin" className="block text-xs font-semibold text-zinc-800">
                  LinkedIn Profile URL
                </label>
                <input
                  id="st-linkedin"
                  type="url"
                  value={formState.linkedinUrl ?? ""}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      linkedinUrl: e.target.value,
                      linkedInUrl: e.target.value,
                    })
                  }
                  placeholder="https://linkedin.com/in/username"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs"
                />
              </div>

              <div>
                <label htmlFor="st-github" className="block text-xs font-semibold text-zinc-800">
                  Portfolio or GitHub URL
                </label>
                <input
                  id="st-github"
                  type="url"
                  disabled={formState.portfolioNotApplicable}
                  value={formState.portfolioNotApplicable ? "" : formState.portfolioUrl ?? ""}
                  onChange={(e) => setFormState({ ...formState, portfolioUrl: e.target.value })}
                  placeholder="https://github.com/username"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs disabled:opacity-50"
                />
                <label className="mt-2 flex items-center gap-2 text-xs text-zinc-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.portfolioNotApplicable}
                    onChange={(e) =>
                      setFormState({ ...formState, portfolioNotApplicable: e.target.checked })
                    }
                    className="accent-[#5145cd]"
                  />
                  Mark Portfolio N/A (redistribute weight across remaining readiness dimensions)
                </label>
              </div>
            </div>
          </section>

          {/* Privacy & DPDP Retention Policy */}
          <section className="rounded-2xl border border-white/80 bg-white/94 backdrop-blur-md p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-zinc-900 flex items-center gap-2 border-b border-zinc-200/80 pb-3">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Privacy &amp; Notification Controls
            </h2>

            <label className="flex items-start gap-2.5 text-xs text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formState.privacySettings?.share_resume_with_booked_mentors ?? true}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    privacySettings: {
                      ...formState.privacySettings,
                      share_resume_with_booked_mentors: e.target.checked,
                    },
                  })
                }
                className="mt-0.5 accent-[#5145cd]"
              />
              <span>
                Allow booked mentors to inspect my attached resume ahead of our confirmed 1:1 session
              </span>
            </label>

            <ul className="space-y-1.5 text-xs text-zinc-600">
              <li className="flex justify-between py-1 border-b border-zinc-100">
                <span>Readiness score visibility</span>
                <strong className="text-zinc-900">Private by default</strong>
              </li>
              <li className="flex justify-between py-1 border-b border-zinc-100">
                <span>Public exposure check</span>
                <strong className="text-zinc-900">Hidden from search &amp; mentors</strong>
              </li>
            </ul>

            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 cursor-pointer"
            >
              Request Data Export or Account Deletion
            </button>
          </section>

          {/* Security & Password Management */}
          <section className="rounded-2xl border border-white/80 bg-white/94 backdrop-blur-md p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-zinc-900 flex items-center gap-2 border-b border-zinc-200/80 pb-3">
              <KeyRound className="h-4 w-4 text-[#5145cd]" />
              Account Security &amp; Password
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-xs font-semibold text-zinc-800">New Password</label>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-600"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-800">
                  Confirm New Password
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs"
                />
              </div>

              {passwordError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              {passwordSuccess && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>Password updated successfully.</span>
                </div>
              )}

              <button
                type="button"
                disabled={isUpdatingPassword || !newPassword}
                onClick={handleUpdatePassword}
                className="w-full rounded-xl bg-[#5145cd] hover:bg-[#4338ca] text-white px-3.5 py-2 text-xs font-semibold shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isUpdatingPassword ? "Updating Password..." : "Update Password"}
              </button>
            </div>
          </section>
        </div>
      </form>

      {/* DPDP Privacy Request Modal */}
      <StudentModal
        open={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
        title="Student Privacy & Data Rights Request"
        subtitle="Handled under DreamX DPDP privacy & lawful retention rules."
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowPrivacyModal(false)}
              className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                if (privacyRequestType === "Purge Stored Resume Artifact Immediately") {
                  await handleRemoveResume();
                }
                await onPrivacyRequest(privacyRequestType);
                setShowPrivacyModal(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#5145cd] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4035b3]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Submit Privacy Request
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs sm:text-sm">
          <select
            value={privacyRequestType}
            onChange={(e) => setPrivacyRequestType(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm"
          >
            <option value="Download Readiness & Booking Data Export">
              Download Personal Data, Readiness History &amp; Reports
            </option>
            <option value="Purge Stored Resume Artifact Immediately">
              Delete Stored Private Resume PDF
            </option>
            <option value="Account Soft-Delete & 30-Day Personal Data Purge">
              Account Soft-Delete (Lawful 8-yr payment &amp; active-dispute exceptions apply)
            </option>
          </select>
          <p className="text-xs text-zinc-500">
            Statutory payment records (8 years), audit logs (3 years), and active dispute files are
            retained under documented legal exceptions.
          </p>
        </div>
      </StudentModal>
    </div>
  );
}
