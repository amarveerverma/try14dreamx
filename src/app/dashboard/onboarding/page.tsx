"use client";

import * as React from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import {
  User,
  GraduationCap,
  Briefcase,
  Target,
  Compass,
  Sparkles,
  FileText,
  ClipboardCheck,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  UploadCloud,
  Trash2,
  ExternalLink,
  AlertCircle,
  Loader2,
  Check,
  SkipForward,
  Save,
  ShieldCheck,
} from "lucide-react";

type CareerStageId = "student" | "fresh_graduate" | "early_career" | "career_switcher";

interface EducationData {
  degree: string;
  institution: string;
  fieldOfStudy: string;
  graduationYear: string;
}

interface WizardData {
  fullName: string;
  phone: string;
  location: string;
  collegeOrCompany: string;
  education: EducationData;
  careerStage: CareerStageId;
  careerGoals: string[];
  primaryChallenge: string;
  targetRole: string;
  targetDomain: string;
  targetCompanyTier: string;
  targetCtcLakhs: string;
  skills: string[];
  interests: string[];
  resumeUrl: string;
  resumeFileName: string;
  linkedinUrl: string;
  portfolioUrl: string;
  portfolioNotApplicable: boolean;
}

const STEPS = [
  { id: 1, title: "Personal Information", shortTitle: "Personal", optional: false, icon: User },
  { id: 2, title: "Education", shortTitle: "Education", optional: true, icon: GraduationCap },
  { id: 3, title: "Career Stage", shortTitle: "Stage", optional: false, icon: Briefcase },
  { id: 4, title: "Career Goals", shortTitle: "Goals", optional: true, icon: Target },
  { id: 5, title: "Target Career & Domain", shortTitle: "Target Role", optional: false, icon: Compass },
  { id: 6, title: "Skills & Interests", shortTitle: "Skills", optional: true, icon: Sparkles },
  { id: 7, title: "Career Evidence", shortTitle: "Evidence", optional: true, icon: FileText },
  { id: 8, title: "Review Information", shortTitle: "Review", optional: false, icon: ClipboardCheck },
  { id: 9, title: "Complete Onboarding", shortTitle: "Complete", optional: false, icon: CheckCircle2 },
  { id: 10, title: "Redirect to Dashboard", shortTitle: "Dashboard", optional: false, icon: ArrowRight },
] as const;

const CAREER_STAGES: Array<{
  id: CareerStageId;
  label: string;
  subtitle: string;
}> = [
  {
    id: "student",
    label: "College / University Student",
    subtitle: "Currently pursuing undergraduate or postgraduate degree; preparing for internships & campus placements.",
  },
  {
    id: "fresh_graduate",
    label: "Fresh Graduate (0–1 YoE)",
    subtitle: "Completed graduation recently and targeting first full-time engineering, product, or analytics role.",
  },
  {
    id: "early_career",
    label: "Early-Career Professional (1–5 YoE)",
    subtitle: "Working full-time and aiming for stronger product firms, staff-track rigor, or compensation jump.",
  },
  {
    id: "career_switcher",
    label: "Career Switcher / Domain Pivot",
    subtitle: "Transitioning domains (e.g. QA/Support to Backend, Services to Product, IC to Architecture).",
  },
];

const CAREER_GOAL_OPTIONS = [
  "Crack Product Tech Interviews",
  "Build Production System Design Depth",
  "Optimize Resume for Top ATS Screening",
  "Switch from Service to Product Companies",
  "Prepare for Senior / Staff Engineering Loop",
  "Master AI / ML Applied Engineering",
  "Negotiate High-Impact Compensation Offer",
  "Land First Engineering Internship / FTE",
];

const TARGET_DOMAINS = [
  "Backend & Distributed Systems",
  "Full Stack Web Engineering",
  "AI / Machine Learning Engineering",
  "Data Engineering & Analytics",
  "Frontend & Design Systems",
  "Cloud, DevOps & SRE",
  "Mobile Engineering (iOS / Android)",
  "Product Management & Strategy",
];

const COMPANY_TIERS = [
  "FAANG / Global Big Tech",
  "High-Growth Unicorns",
  "Product SaaS Companies",
  "Fintech & Payments",
  "Early-Stage AI Startups",
];

const SUGGESTED_SKILLS = [
  "TypeScript", "JavaScript", "Python", "Java", "Go", "C++", "React", "Next.js",
  "Node.js", "PostgreSQL", "System Design", "Docker", "Kubernetes", "AWS", "DSA", "SQL",
];

const SUGGESTED_INTERESTS = [
  "Distributed Architecture", "LLM Applications", "High-Scale APIs",
  "Developer Tooling", "Cloud Infrastructure", "Fintech Systems",
  "Consumer Web Performance", "Open Source Contribution",
];

const INITIAL_DATA: WizardData = {
  fullName: "",
  phone: "",
  location: "",
  collegeOrCompany: "",
  education: { degree: "", institution: "", fieldOfStudy: "", graduationYear: "" },
  careerStage: "early_career",
  careerGoals: [],
  primaryChallenge: "",
  targetRole: "",
  targetDomain: "Backend & Distributed Systems",
  targetCompanyTier: "Product SaaS Companies",
  targetCtcLakhs: "",
  skills: [],
  interests: [],
  resumeUrl: "",
  resumeFileName: "",
  linkedinUrl: "",
  portfolioUrl: "",
  portfolioNotApplicable: false,
};

export default function StudentOnboardingWizardPage() {
  const { user } = useAuth();
  const [step, setStep] = React.useState<number>(1);
  const [completedSteps, setCompletedSteps] = React.useState<number[]>([]);
  const [data, setData] = React.useState<WizardData>(INITIAL_DATA);
  const [customSkill, setCustomSkill] = React.useState("");
  const [customInterest, setCustomInterest] = React.useState("");
  const [loadingDraft, setLoadingDraft] = React.useState(true);
  const [savingDraft, setSavingDraft] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [uploadingResume, setUploadingResume] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [nextDestination, setNextDestination] = React.useState<string>("/dashboard");

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const nextParam = new URLSearchParams(window.location.search).get("next");
      if (nextParam && nextParam.startsWith("/") && !nextParam.startsWith("/login")) {
        setNextDestination(nextParam);
      }
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      setLoadingDraft(true);
      try {
        const res = await fetch("/api/student/onboarding/draft", { cache: "no-store" });
        if (!res.ok) {
          setLoadingDraft(false);
          return;
        }
        const json = await res.json();
        if (cancelled) return;

        const p = json.profile || {};
        const sp = json.studentProfile || {};
        const edu = (sp.education || {}) as Record<string, string>;

        setData({
          fullName: p.full_name || user?.name || "",
          phone: p.phone || "",
          location: sp.location || "",
          collegeOrCompany: sp.college_or_company || "",
          education: {
            degree: edu.degree || "",
            institution: edu.institution || "",
            fieldOfStudy: edu.fieldOfStudy || "",
            graduationYear: edu.graduationYear || "",
          },
          careerStage: (sp.career_stage || p.segment || "early_career") as CareerStageId,
          careerGoals: Array.isArray(sp.career_goals) ? sp.career_goals : [],
          primaryChallenge: sp.primary_challenge || "",
          targetRole: sp.target_role || p.target_role || "",
          targetDomain: sp.target_domain || "Backend & Distributed Systems",
          targetCompanyTier: sp.target_company_tier || p.target_company_tier || "Product SaaS Companies",
          targetCtcLakhs: sp.target_ctc_lakhs ? String(sp.target_ctc_lakhs) : "",
          skills: Array.isArray(sp.skills) ? sp.skills : [],
          interests: Array.isArray(sp.interests) ? sp.interests : [],
          resumeUrl: sp.resume_url || "",
          resumeFileName: sp.resume_file_name || "",
          linkedinUrl: sp.linkedin_url || p.linkedin_url || "",
          portfolioUrl: sp.portfolio_url || p.github_url || "",
          portfolioNotApplicable: Boolean(sp.portfolio_not_applicable),
        });

        const savedStep = Number(sp.onboarding_step || 1);
        if (savedStep >= 1 && savedStep <= 9) {
          setStep(savedStep);
        }
        if (Array.isArray(sp.completed_steps)) {
          setCompletedSteps(sp.completed_steps);
        }
      } catch {
        // Silent network fallback handled by manual entry
      } finally {
        if (!cancelled) setLoadingDraft(false);
      }
    }
    hydrate();
    return () => {
      cancelled = true;
    };
  }, [user?.name]);

  const persistDraft = async (nextStep: number, nextCompleted: number[]) => {
    setSavingDraft(true);
    try {
      const res = await fetch("/api/student/onboarding/draft", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: nextStep,
          completedSteps: nextCompleted,
          fullName: data.fullName,
          phone: data.phone,
          location: data.location,
          collegeOrCompany: data.collegeOrCompany,
          education: data.education,
          careerStage: data.careerStage,
          careerGoals: data.careerGoals,
          primaryChallenge: data.primaryChallenge,
          targetRole: data.targetRole,
          targetDomain: data.targetDomain,
          targetCompanyTier: data.targetCompanyTier,
          targetCtcLakhs: data.targetCtcLakhs ? Number(data.targetCtcLakhs) : null,
          skills: data.skills,
          interests: data.interests,
          resumeUrl: data.resumeUrl || null,
          resumeFileName: data.resumeFileName || null,
          linkedinUrl: data.linkedinUrl || null,
          portfolioUrl: data.portfolioNotApplicable ? null : data.portfolioUrl || null,
          portfolioNotApplicable: data.portfolioNotApplicable,
          githubUrl: data.portfolioNotApplicable ? null : data.portfolioUrl || null,
        }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Could not save onboarding progress.");
      }
      setStatusMessage("Progress saved");
      setTimeout(() => setStatusMessage(null), 2000);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save draft.");
      return false;
    } finally {
      setSavingDraft(false);
    }
  };

  const validateCurrentStep = (): boolean => {
    setError(null);
    if (step === 1 && !data.fullName.trim()) {
      setError("Please enter your full name before continuing.");
      return false;
    }
    if (step === 5 && !data.targetRole.trim()) {
      setError("Please specify your target role (e.g. Backend Engineer, SDE-2, AI Engineer).");
      return false;
    }
    return true;
  };

  const goToNext = async (skipCurrent = false) => {
    if (!skipCurrent && !validateCurrentStep()) return;
    setError(null);
    const nextStep = Math.min(9, step + 1);
    const updatedCompleted = Array.from(new Set([...completedSteps, step])).sort((a, b) => a - b);
    setCompletedSteps(updatedCompleted);
    await persistDraft(nextStep, updatedCompleted);
    setStep(nextStep);
  };

  const goBack = () => {
    setError(null);
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleResumeUpload = async (file: File) => {
    setError(null);
    setUploadingResume(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/student/resume", { method: "POST", body: formData });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to upload resume.");
      setData((prev) => ({
        ...prev,
        resumeUrl: json.resumeUrl || "",
        resumeFileName: json.resumeFileName || file.name,
      }));
      setStatusMessage("Resume uploaded securely");
      setTimeout(() => setStatusMessage(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Resume upload failed.");
    } finally {
      setUploadingResume(false);
    }
  };

  const handleClearResume = async () => {
    setUploadingResume(true);
    try {
      await fetch("/api/student/resume", { method: "DELETE" });
      setData((prev) => ({ ...prev, resumeUrl: "", resumeFileName: "" }));
    } finally {
      setUploadingResume(false);
    }
  };

  const handleCompleteOnboarding = async () => {
    setError(null);
    if (!data.fullName.trim()) {
      setError("Full name is required. Jump to Step 1 to add your name.");
      return;
    }
    if (!data.targetRole.trim()) {
      setError("Target role is required. Jump to Step 5 to choose your target role.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/student/onboarding/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: data.fullName.trim(),
          phone: data.phone.trim(),
          location: data.location.trim(),
          collegeOrCompany: data.collegeOrCompany.trim(),
          education: data.education,
          careerStage: data.careerStage,
          careerGoals: data.careerGoals,
          primaryChallenge: data.primaryChallenge.trim(),
          targetRole: data.targetRole.trim(),
          targetDomain: data.targetDomain.trim(),
          targetCompanyTier: data.targetCompanyTier,
          targetCtcLakhs: data.targetCtcLakhs ? Number(data.targetCtcLakhs) : null,
          skills: data.skills,
          interests: data.interests,
          resumeUrl: data.resumeUrl || null,
          resumeFileName: data.resumeFileName || null,
          linkedinUrl: data.linkedinUrl.trim() || null,
          portfolioUrl: data.portfolioNotApplicable ? null : data.portfolioUrl.trim() || null,
          githubUrl: data.portfolioNotApplicable ? null : data.portfolioUrl.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not complete onboarding.");

      if (typeof window !== "undefined") {
        document.cookie = "dreamx_role=student; path=/; max-age=2592000; SameSite=Lax";
        document.cookie = "dreamx_onboarded=true; path=/; max-age=2592000; SameSite=Lax";
        document.cookie = "dreamx_auth=true; path=/; max-age=2592000; SameSite=Lax";
        try {
          const rawUser = localStorage.getItem("dreamx_user");
          if (rawUser) {
            const parsed = JSON.parse(rawUser);
            parsed.onboarding_completed = true;
            parsed.name = data.fullName.trim();
            localStorage.setItem("dreamx_user", JSON.stringify(parsed));
          }
        } catch {
          // ignore localStorage sync issue
        }
      }

      setCompletedSteps([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      setStep(10);

      setTimeout(() => {
        if (typeof window !== "undefined") {
          window.location.replace(nextDestination);
        }
      }, 1100);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed. Please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleItem = (field: "careerGoals" | "skills" | "interests", val: string) => {
    setData((prev) => ({
      ...prev,
      [field]: prev[field].includes(val)
        ? prev[field].filter((item) => item !== val)
        : [...prev[field], val],
    }));
  };

  const addCustomTag = (field: "skills" | "interests", value: string, clearFn: () => void) => {
    const cleaned = value.trim();
    if (!cleaned) return;
    setData((prev) => ({
      ...prev,
      [field]: prev[field].includes(cleaned) ? prev[field] : [...prev[field], cleaned],
    }));
    clearFn();
  };

  const currentMeta = STEPS[step - 1];

  return (
    <div className="min-h-screen bg-[#fcf9f8] text-[#1c1b1b] py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Bar */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e7e7eb]">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#3828b5] flex items-center justify-center text-white font-bold text-xs">
                DX
              </div>
              <span className="font-extrabold text-base tracking-tight">DreamX</span>
            </Link>
            <span className="text-gray-300">|</span>
            <span className="text-[11px] font-bold text-[#3828b5] bg-[#3828b5]/10 px-2.5 py-0.5 rounded-full font-mono">
              Student Onboarding • Step {step} of 10
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {savingDraft && (
              <span className="inline-flex items-center gap-1.5 text-zinc-500 font-mono">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving draft...
              </span>
            )}
            {statusMessage && !savingDraft && (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold font-mono">
                <CheckCircle2 className="w-3.5 h-3.5" /> {statusMessage}
              </span>
            )}
            <span className="text-zinc-500 font-medium hidden sm:inline">
              {user?.email || ""}
            </span>
          </div>
        </header>

        {/* 10-Step Progress Rail */}
        <nav aria-label="Onboarding progress" className="bg-white rounded-2xl border border-[#e7e7eb] p-4 shadow-xs">
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const isCurrent = step === s.id;
              const isDone = completedSteps.includes(s.id) || s.id < step;
              const canJump = s.id <= Math.max(step, ...completedSteps, 1) && step < 10;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!canJump}
                  onClick={() => {
                    if (canJump) {
                      setError(null);
                      setStep(s.id);
                    }
                  }}
                  className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border text-center transition-all ${
                    isCurrent
                      ? "border-[#3828b5] bg-indigo-50/70 text-[#3828b5]"
                      : isDone
                      ? "border-emerald-200 bg-emerald-50/50 text-emerald-800 hover:border-emerald-300"
                      : "border-transparent bg-zinc-50/70 text-zinc-400"
                  } ${canJump ? "cursor-pointer" : "cursor-default"}`}
                >
                  <div className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold">
                    {isDone && !isCurrent ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                  </div>
                  <span className="text-[10px] font-semibold leading-tight truncate w-full">
                    {s.id}. {s.shortTitle}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Main Card */}
        {loadingDraft ? (
          <div className="bg-white rounded-2xl border border-[#e7e7eb] p-12 flex flex-col items-center justify-center gap-3 shadow-xs">
            <Loader2 className="w-8 h-8 text-[#3828b5] animate-spin" />
            <p className="text-xs font-mono text-zinc-500">Restoring your saved student onboarding progress...</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#e7e7eb] shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#e7e7eb]">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#3828b5]">
                    Step {step} of 10
                  </span>
                  {currentMeta.optional && (
                    <span className="text-[10px] font-semibold bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-full">
                      Optional — Skippable
                    </span>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#1c1b1b] tracking-tight mt-1">
                  {currentMeta.title}
                </h1>
              </div>

              {step < 8 && (
                <button
                  type="button"
                  onClick={() => persistDraft(step, completedSteps)}
                  disabled={savingDraft}
                  className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e7e7eb] text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Save Progress
                </button>
              )}
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span className="font-semibold">{error}</span>
              </div>
            )}

            {/* Step 1: Personal Information */}
            {step === 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="font-bold text-[#1c1b1b]">Full Name *</label>
                  <input
                    type="text"
                    value={data.fullName}
                    onChange={(e) => setData((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="e.g. Ananya Sharma"
                    className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white font-medium"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-bold text-[#1c1b1b]">Email Address (Verified Account)</label>
                  <input
                    type="email"
                    value={user?.email || ""}
                    disabled
                    className="w-full px-3.5 py-2.5 bg-zinc-100 border border-[#e7e7eb] rounded-lg text-zinc-500 font-medium cursor-not-allowed"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-bold text-[#1c1b1b]">Phone Number (Optional)</label>
                  <input
                    type="tel"
                    value={data.phone}
                    onChange={(e) => setData((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-bold text-[#1c1b1b]">City / Location (Optional)</label>
                  <input
                    type="text"
                    value={data.location}
                    onChange={(e) => setData((p) => ({ ...p, location: e.target.value }))}
                    placeholder="e.g. Bengaluru, India"
                    className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-bold text-[#1c1b1b]">Current Organization or College (Optional)</label>
                  <input
                    type="text"
                    value={data.collegeOrCompany}
                    onChange={(e) => setData((p) => ({ ...p, collegeOrCompany: e.target.value }))}
                    placeholder="e.g. NIT Trichy / Acme Technologies"
                    className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white"
                  />
                </div>
              </div>
            )}

            {/* Step 2: Education */}
            {step === 2 && (
              <div className="space-y-4 text-xs">
                <p className="text-zinc-600">
                  Add your highest or current academic qualification so mentors understand your background. You can also skip this step cleanly.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1c1b1b]">Degree / Program</label>
                    <input
                      type="text"
                      value={data.education.degree}
                      onChange={(e) =>
                        setData((p) => ({ ...p, education: { ...p.education, degree: e.target.value } }))
                      }
                      placeholder="e.g. B.Tech / B.E. / MCA / MBA"
                      className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1c1b1b]">Institution / University</label>
                    <input
                      type="text"
                      value={data.education.institution}
                      onChange={(e) =>
                        setData((p) => ({ ...p, education: { ...p.education, institution: e.target.value } }))
                      }
                      placeholder="e.g. IIIT Hyderabad / Delhi University"
                      className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1c1b1b]">Field of Study / Specialization</label>
                    <input
                      type="text"
                      value={data.education.fieldOfStudy}
                      onChange={(e) =>
                        setData((p) => ({ ...p, education: { ...p.education, fieldOfStudy: e.target.value } }))
                      }
                      placeholder="e.g. Computer Science & Engineering"
                      className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1c1b1b]">Graduation Year</label>
                    <input
                      type="text"
                      value={data.education.graduationYear}
                      onChange={(e) =>
                        setData((p) => ({ ...p, education: { ...p.education, graduationYear: e.target.value } }))
                      }
                      placeholder="e.g. 2025"
                      className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Career Stage */}
            {step === 3 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {CAREER_STAGES.map((stage) => {
                  const selected = data.careerStage === stage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => setData((p) => ({ ...p, careerStage: stage.id }))}
                      className={`p-4 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        selected
                          ? "border-[#3828b5] bg-indigo-50/50"
                          : "border-[#e7e7eb] hover:border-zinc-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm text-[#1c1b1b]">{stage.label}</span>
                        {selected && <CheckCircle2 className="w-4 h-4 text-[#3828b5]" />}
                      </div>
                      <p className="text-zinc-600 leading-relaxed">{stage.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Step 4: Career Goals */}
            {step === 4 && (
              <div className="space-y-4 text-xs">
                <p className="text-zinc-600">Select your primary objectives so your Career Journey starts tailored to you (optional).</p>
                <div className="flex flex-wrap gap-2">
                  {CAREER_GOAL_OPTIONS.map((goal) => {
                    const active = data.careerGoals.includes(goal);
                    return (
                      <button
                        key={goal}
                        type="button"
                        onClick={() => toggleItem("careerGoals", goal)}
                        className={`px-3 py-2 rounded-xl border font-semibold transition-all cursor-pointer ${
                          active
                            ? "bg-[#3828b5] border-[#3828b5] text-white"
                            : "bg-white border-[#e7e7eb] text-zinc-700 hover:border-zinc-300"
                        }`}
                      >
                        {active ? `✓ ${goal}` : `+ ${goal}`}
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-1.5 pt-2">
                  <label className="font-bold text-[#1c1b1b]">Biggest Current Career Challenge (Optional)</label>
                  <textarea
                    rows={3}
                    value={data.primaryChallenge}
                    onChange={(e) => setData((p) => ({ ...p, primaryChallenge: e.target.value }))}
                    placeholder="e.g. Passing System Design rounds for senior backend roles, or structuring impactful project bullets."
                    className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white"
                  />
                </div>
              </div>
            )}

            {/* Step 5: Target Career & Domain */}
            {step === 5 && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1c1b1b]">Target Role *</label>
                    <input
                      type="text"
                      value={data.targetRole}
                      onChange={(e) => setData((p) => ({ ...p, targetRole: e.target.value }))}
                      placeholder="e.g. Senior Backend Engineer (L5)"
                      className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white font-medium"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1c1b1b]">Target Domain</label>
                    <select
                      value={data.targetDomain}
                      onChange={(e) => setData((p) => ({ ...p, targetDomain: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white font-medium"
                    >
                      {TARGET_DOMAINS.map((dom) => (
                        <option key={dom} value={dom}>{dom}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1c1b1b]">Target Company Tier</label>
                    <select
                      value={data.targetCompanyTier}
                      onChange={(e) => setData((p) => ({ ...p, targetCompanyTier: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white font-medium"
                    >
                      {COMPANY_TIERS.map((tier) => (
                        <option key={tier} value={tier}>{tier}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1c1b1b]">Target Annual Compensation (₹ LPA, Optional)</label>
                    <input
                      type="number"
                      min={3}
                      max={300}
                      value={data.targetCtcLakhs}
                      onChange={(e) => setData((p) => ({ ...p, targetCtcLakhs: e.target.value }))}
                      placeholder="e.g. 32"
                      className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 6: Skills & Interests */}
            {step === 6 && (
              <div className="space-y-5 text-xs">
                <div className="space-y-2">
                  <label className="font-bold text-[#1c1b1b] block">Core Technical & Professional Skills</label>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTED_SKILLS.map((sk) => {
                      const active = data.skills.includes(sk);
                      return (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => toggleItem("skills", sk)}
                          className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer transition-all ${
                            active ? "bg-[#3828b5] text-white border-[#3828b5]" : "bg-white text-zinc-700 border-[#e7e7eb]"
                          }`}
                        >
                          {active ? `✓ ${sk}` : `+ ${sk}`}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2 pt-1 max-w-md">
                    <input
                      type="text"
                      value={customSkill}
                      onChange={(e) => setCustomSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCustomTag("skills", customSkill, () => setCustomSkill(""));
                        }
                      }}
                      placeholder="Add another skill..."
                      className="flex-1 px-3 py-2 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5]"
                    />
                    <button
                      type="button"
                      onClick={() => addCustomTag("skills", customSkill, () => setCustomSkill(""))}
                      className="px-3 py-2 rounded-lg bg-zinc-900 text-white font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#e7e7eb]">
                  <label className="font-bold text-[#1c1b1b] block">Career Focus & Interests</label>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTED_INTERESTS.map((item) => {
                      const active = data.interests.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleItem("interests", item)}
                          className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer transition-all ${
                            active ? "bg-indigo-700 text-white border-indigo-700" : "bg-white text-zinc-700 border-[#e7e7eb]"
                          }`}
                        >
                          {active ? `✓ ${item}` : `+ ${item}`}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2 pt-1 max-w-md">
                    <input
                      type="text"
                      value={customInterest}
                      onChange={(e) => setCustomInterest(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCustomTag("interests", customInterest, () => setCustomInterest(""));
                        }
                      }}
                      placeholder="Add another interest..."
                      className="flex-1 px-3 py-2 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5]"
                    />
                    <button
                      type="button"
                      onClick={() => addCustomTag("interests", customInterest, () => setCustomInterest(""))}
                      className="px-3 py-2 rounded-lg bg-zinc-900 text-white font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Step 7: Career Evidence (Optional Resume, LinkedIn & Portfolio) */}
            {step === 7 && (
              <div className="space-y-5 text-xs">
                <p className="text-zinc-600">
                  Optionally upload your resume or link your LinkedIn/portfolio. Resumes are stored privately and shared only with mentors you book. You can skip this entirely and upload later in your profile or booking flow.
                </p>

                <div className="p-4 rounded-xl border border-dashed border-[#c7c5d8] bg-[#f6f3f2]/60 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-[#1c1b1b]">Resume PDF / DOC / DOCX (Optional, Max 5 MB)</p>
                      <p className="text-zinc-500 mt-0.5">
                        {data.resumeFileName ? `Uploaded: ${data.resumeFileName}` : "No file uploaded yet."}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#3828b5] hover:bg-[#2e2195] text-white font-bold cursor-pointer">
                        {uploadingResume ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                        <span>{data.resumeUrl ? "Replace Resume" : "Upload Resume"}</span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,application/pdf"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleResumeUpload(file);
                          }}
                        />
                      </label>
                      {data.resumeUrl && (
                        <button
                          type="button"
                          onClick={handleClearResume}
                          disabled={uploadingResume}
                          className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                          aria-label="Remove uploaded resume"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1c1b1b]">LinkedIn Profile URL (Optional)</label>
                    <input
                      type="url"
                      value={data.linkedinUrl}
                      onChange={(e) => setData((p) => ({ ...p, linkedinUrl: e.target.value }))}
                      placeholder="https://linkedin.com/in/your-handle"
                      className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1c1b1b]">Portfolio or GitHub URL (Optional)</label>
                    <input
                      type="url"
                      disabled={data.portfolioNotApplicable}
                      value={data.portfolioNotApplicable ? "" : data.portfolioUrl}
                      onChange={(e) => setData((p) => ({ ...p, portfolioUrl: e.target.value }))}
                      placeholder="https://github.com/username or personal site"
                      className="w-full px-3.5 py-2.5 bg-[#f6f3f2] border border-[#e7e7eb] rounded-lg focus:outline-none focus:border-[#3828b5] focus:bg-white disabled:opacity-50"
                    />
                    <label className="inline-flex items-center gap-2 text-[11px] text-zinc-600 pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.portfolioNotApplicable}
                        onChange={(e) => setData((p) => ({ ...p, portfolioNotApplicable: e.target.checked }))}
                      />
                      Not applicable / I do not use a public portfolio
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Step 8: Review Information */}
            {step === 8 && (
              <div className="space-y-4 text-xs">
                <p className="text-zinc-600">
                  Review your details below. Everything here automatically syncs into your editable Student Profile.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      stepId: 1,
                      label: "Personal Information",
                      value: `${data.fullName || "—"} • ${data.location || "Location skipped"} • ${data.collegeOrCompany || "Org skipped"}`,
                    },
                    {
                      stepId: 2,
                      label: "Education",
                      value: data.education.degree || data.education.institution
                        ? `${data.education.degree || ""} ${data.education.fieldOfStudy ? `(${data.education.fieldOfStudy})` : ""} — ${data.education.institution || ""} ${data.education.graduationYear || ""}`.trim()
                        : "Skipped (can be added later in Profile)",
                    },
                    {
                      stepId: 3,
                      label: "Career Stage",
                      value: CAREER_STAGES.find((c) => c.id === data.careerStage)?.label || data.careerStage,
                    },
                    {
                      stepId: 4,
                      label: "Career Goals",
                      value: data.careerGoals.length > 0 ? data.careerGoals.join(", ") : "Skipped (can be added later)",
                    },
                    {
                      stepId: 5,
                      label: "Target Career & Domain",
                      value: `${data.targetRole || "—"} • ${data.targetDomain} • ${data.targetCompanyTier}${data.targetCtcLakhs ? ` • ₹${data.targetCtcLakhs} LPA` : ""}`,
                    },
                    {
                      stepId: 6,
                      label: "Skills & Interests",
                      value: `${data.skills.length} skills, ${data.interests.length} interests selected`,
                    },
                    {
                      stepId: 7,
                      label: "Career Evidence",
                      value: `${data.resumeFileName ? `Resume: ${data.resumeFileName}` : "No resume uploaded"} • ${data.linkedinUrl ? "LinkedIn linked" : "No LinkedIn"} • ${data.portfolioUrl ? "Portfolio linked" : "No portfolio"}`,
                    },
                  ].map((item) => (
                    <div key={item.stepId} className="p-3.5 rounded-xl border border-[#e7e7eb] bg-[#fcf9f8] flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="font-bold text-[#1c1b1b]">{item.label}</p>
                        <p className="text-zinc-600 leading-relaxed">{item.value}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(item.stepId)}
                        className="shrink-0 text-[#3828b5] font-bold hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Step 9: Complete Onboarding */}
            {step === 9 && (
              <div className="space-y-5 text-xs">
                <div className="p-5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                  <div className="flex items-center gap-2 text-[#3828b5] font-bold text-sm">
                    <ShieldCheck className="w-5 h-5" />
                    Ready to Activate Your Student Workspace
                  </div>
                  <p className="text-zinc-700 leading-relaxed">
                    Completing onboarding immediately unlocks mentor discovery, booking & escrow workflows, structured session reports, and your Career Journey tracker.
                    Your optional <strong>8-Dimension Readiness Assessment</strong> remains accessible anytime inside your Student Dashboard whenever you wish to take it.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleCompleteOnboarding}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#3828b5] hover:bg-[#2e2195] text-white font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>{submitting ? "Activating Your Profile..." : "Complete Onboarding & Continue"}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Step 10: Redirect to Student Dashboard */}
            {step === 10 && (
              <div className="py-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-xl font-extrabold text-[#1c1b1b]">
                    Onboarding Complete!
                  </h2>
                  <p className="text-xs text-zinc-600 max-w-md mx-auto leading-relaxed">
                    All your profile details have been synchronized to your student workspace. Redirecting you to your Student Dashboard now...
                  </p>
                </div>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== "undefined") {
                        window.location.replace(nextDestination);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3828b5] hover:bg-[#2e2195] text-white font-bold text-xs shadow-sm cursor-pointer"
                  >
                    <span>Go to Student Dashboard Now</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Navigation Footer (Steps 1-8 & Step 9 back) */}
            {step < 10 && (
              <div className="pt-4 border-t border-[#e7e7eb] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={goBack}
                  disabled={step === 1 || submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#e7e7eb] text-xs font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>

                <div className="flex items-center gap-2">
                  {currentMeta.optional && step < 8 && (
                    <button
                      type="button"
                      onClick={() => goToNext(true)}
                      disabled={savingDraft}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#e7e7eb] text-xs font-semibold text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                    >
                      <SkipForward className="w-3.5 h-3.5" /> Skip for now
                    </button>
                  )}

                  {step < 9 && (
                    <button
                      type="button"
                      onClick={() => goToNext(false)}
                      disabled={savingDraft}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#3828b5] hover:bg-[#2e2195] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
                    >
                      <span>{step === 8 ? "Proceed to Completion" : "Save & Continue"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
