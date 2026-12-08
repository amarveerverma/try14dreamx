"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import { useAuth } from "@/lib/auth-context";
import { MotionCard } from "@/components/ui/motion";
import {
  MENTOR_PAYOUT_PERCENT,
  MIN_MENTOR_YOE,
  MVP_SERVICES_LIST,
  PLATFORM_COMMISSION_PERCENT,
  calculateApprovedCommercialSplit,
} from "@/config";
import type { ServiceCode } from "@/lib/supabase/types";
import { StepNavigation } from "@/components/mentor/onboarding/StepNavigation";
import { Step1Introduction } from "@/components/mentor/onboarding/Step1Introduction";
import { Step2WorkExperience } from "@/components/mentor/onboarding/Step2WorkExperience";
import { Step3Education } from "@/components/mentor/onboarding/Step3Education";
import { Step4Expertise } from "@/components/mentor/onboarding/Step4Expertise";
import { Step5Services } from "@/components/mentor/onboarding/Step5Services";
import { Step6Verification } from "@/components/mentor/onboarding/Step6Verification";
import { Step7Qualification } from "@/components/mentor/onboarding/Step7Qualification";
import { Step8Availability } from "@/components/mentor/onboarding/Step8Availability";
import { Step9Preview } from "@/components/mentor/onboarding/Step9Preview";
import { Step10Submission } from "@/components/mentor/onboarding/Step10Submission";
import {
  getHighestUnlockedStep,
  validateOnboardingStep,
  type ApplicationStatusRecord,
  type AssessmentAppealRecord,
  type AvailabilityExceptionEntry,
  type OnboardingDraftFormState,
  type ServiceApprovalRecord,
  type ServiceAssessmentRecord,
  type UploadedVerificationDoc,
  type VerificationEventEntry,
} from "@/components/mentor/onboarding/types";
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudCheck,
  Loader2,
  Lock,
  RefreshCw,
} from "lucide-react";

const DEFAULT_FORM_STATE: OnboardingDraftFormState = {
  fullName: "",
  phone: "",
  photoUrl: "",
  headline: "",
  bio: "",
  location: "Bengaluru, India",
  languages: ["English"],
  linkedinUrl: "",
  portfolioUrl: "",
  currentEmployer: "",
  jobTitle: "",
  yearsOfExperience: 5,
  workExperiences: [],
  educationList: [],
  selectedDomains: [],
  skills: [],
  specialization: "",
  targetAudience: ["Early Career Engineers (1–4 YoE)"],
  careerGoals: ["Crack Tier-1 Product / FAANG Loops"],
  relevantExpertiseSummary: "",
  selectedServices: ["S01", "S05", "S06"],
  verificationTrack: "employed",
  workEmail: "",
  idDocumentType: "pan",
  idDocumentMasked: "",
  inProgressAssessments: {},
  timezone: "Asia/Kolkata",
  weeklyHours: 5,
  smartMatchOptIn: true,
  availabilitySlots: [
    {
      day_of_week: 1,
      start_time: "19:00:00",
      end_time: "21:00:00",
      is_active: true,
    },
    {
      day_of_week: 2,
      start_time: "19:00:00",
      end_time: "21:00:00",
      is_active: true,
    },
    {
      day_of_week: 3,
      start_time: "19:00:00",
      end_time: "21:00:00",
      is_active: true,
    },
    {
      day_of_week: 4,
      start_time: "19:00:00",
      end_time: "21:00:00",
      is_active: true,
    },
    {
      day_of_week: 5,
      start_time: "19:00:00",
      end_time: "21:00:00",
      is_active: true,
    },
    {
      day_of_week: 6,
      start_time: "10:00:00",
      end_time: "12:00:00",
      is_active: true,
    },
    {
      day_of_week: 0,
      start_time: "18:00:00",
      end_time: "20:00:00",
      is_active: true,
    },
  ],
  payoutMethod: "upi",
  upiId: "",
  accountNumber: "",
  ifscCode: "",
  acceptedSlaTerms: false,
};

function formatYearMonthFallback(
  year: unknown,
  month?: unknown
): string {
  const y = Number(year);
  if (!Number.isFinite(y) || y < 1970) return "";
  const m = Number(month);
  if (Number.isFinite(m) && m >= 1 && m <= 12) {
    return `${y}-${String(m).padStart(2, "0")}`;
  }
  return `${y}-01`;
}

function MentorOnboardingWizard() {
  const searchParams = useSearchParams();
  const { user, isLoading: authLoading, refreshProfile } = useAuth();

  const [loadingInitial, setLoadingInitial] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [step, setStep] = React.useState<number>(1);
  const [completedSteps, setCompletedSteps] = React.useState<number[]>([]);
  const [navNotice, setNavNotice] = React.useState<string | null>(null);
  const [stepDirection, setStepDirection] = React.useState<1 | -1>(1);
  const [stepError, setStepError] = React.useState<string | null>(null);

  const [saveState, setSaveState] = React.useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [lastSavedAt, setLastSavedAt] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const [formState, setFormState] =
    React.useState<OnboardingDraftFormState>(DEFAULT_FORM_STATE);

  // Server-backed live verification, qualification, and submission state
  const [workEmailVerified, setWorkEmailVerified] = React.useState(false);
  const [domainRecognized, setDomainRecognized] = React.useState<
    boolean | null
  >(null);
  const [uploadedDocs, setUploadedDocs] = React.useState<
    UploadedVerificationDoc[]
  >([]);
  const [verificationEvents, setVerificationEvents] = React.useState<
    VerificationEventEntry[]
  >([]);
  const [application, setApplication] =
    React.useState<ApplicationStatusRecord | null>(null);
  const [mentorVerificationStatus, setMentorVerificationStatus] =
    React.useState<string>("pending");
  const [serviceApprovals, setServiceApprovals] = React.useState<
    ServiceApprovalRecord[]
  >([]);
  const [assessments, setAssessments] = React.useState<
    ServiceAssessmentRecord[]
  >([]);
  const [appeals, setAppeals] = React.useState<AssessmentAppealRecord[]>([]);
  const [availabilityExceptions, setAvailabilityExceptions] = React.useState<
    AvailabilityExceptionEntry[]
  >([]);

  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitSuccessAppId, setSubmitSuccessAppId] = React.useState<
    string | null
  >(null);
  const [isOnboarded, setIsOnboarded] = React.useState(false);

  const hydratedRef = React.useRef(false);

  const hydrateFromServer = React.useCallback(
    async (preserveStep = false) => {
      try {
        setLoadError(null);
        const res = await fetch("/api/mentor/onboarding/draft");
        if (!res.ok) {
          throw new Error("Unable to load your onboarding dossier.");
        }
        const data = await res.json();

        const prof = data?.profile;
        const mp = data?.mentorProfile;
        const app = data?.application as ApplicationStatusRecord | null;
        const payload = (data?.draft?.draft_payload ||
          {}) as Partial<OnboardingDraftFormState>;

        setApplication(app ?? null);
        setMentorVerificationStatus(mp?.verification_status || "pending");
        setIsOnboarded(Boolean(prof?.onboarding_completed || mp?.id));
        setUploadedDocs(
          Array.isArray(data?.documents) ? data.documents : []
        );
        setVerificationEvents(
          Array.isArray(data?.verificationEvents) ? data.verificationEvents : []
        );
        setServiceApprovals(
          Array.isArray(data?.serviceApprovals) ? data.serviceApprovals : []
        );
        setAssessments(
          Array.isArray(data?.assessments) ? data.assessments : []
        );
        setAppeals(Array.isArray(data?.appeals) ? data.appeals : []);
        setAvailabilityExceptions(
          Array.isArray(data?.availabilityExceptions)
            ? data.availabilityExceptions
            : []
        );

        const isWorkVerified = Boolean(
          mp?.work_email_verified || app?.work_email_verified
        );
        setWorkEmailVerified(isWorkVerified);

        // Merge structured DB tables + saved draft_payload without inventing fake values
        const payloadExp = Array.isArray(payload.workExperiences)
          ? payload.workExperiences
          : null;
        const dbExp = Array.isArray(data?.workExperiences)
          ? (data.workExperiences as Array<Record<string, unknown>>).map(
              (w, idx) => ({
                company_name: String(w.company_name || ""),
                role_title: String(w.role_title || ""),
                employment_type: String(w.employment_type || "full_time"),
                start_date:
                  payloadExp?.[idx]?.start_date ||
                  formatYearMonthFallback(w.start_year, w.start_month),
                end_date: w.is_current
                  ? ""
                  : payloadExp?.[idx]?.end_date ||
                    formatYearMonthFallback(w.end_year, w.end_month),
                is_current: Boolean(w.is_current),
                description: String(w.description || ""),
                relevant_expertise: Array.isArray(
                  payloadExp?.[idx]?.relevant_expertise
                )
                  ? payloadExp[idx].relevant_expertise
                  : [],
              })
            )
          : [];

        const payloadEdu = Array.isArray(payload.educationList)
          ? payload.educationList
          : null;
        const dbEdu = Array.isArray(data?.education)
          ? (data.education as Array<Record<string, unknown>>).map((e, idx) => ({
              institution_name: String(e.institution_name || ""),
              degree: String(e.degree || ""),
              field_of_study: String(e.field_of_study || ""),
              graduation_date:
                payloadEdu?.[idx]?.graduation_date ||
                formatYearMonthFallback(e.graduation_year),
              details: payloadEdu?.[idx]?.details || "",
            }))
          : [];

        const dbSlots = Array.isArray(data?.availabilitySlots)
          ? (data.availabilitySlots as Array<Record<string, unknown>>).map(
              (s) => ({
                id: String(s.id || ""),
                day_of_week: Number(s.day_of_week ?? 1),
                start_time: String(s.start_time || "19:00:00"),
                end_time: String(s.end_time || "21:00:00"),
                is_active: s.is_active !== false,
              })
            )
          : [];

        setFormState((prev) => ({
          ...prev,
          fullName: String(
            payload.fullName || prof?.full_name || prev.fullName || ""
          ),
          phone: String(payload.phone || prof?.phone || prev.phone || ""),
          photoUrl: String(
            payload.photoUrl || prof?.avatar_url || prev.photoUrl || ""
          ),
          headline: String(payload.headline || mp?.headline || ""),
          bio: String(payload.bio || mp?.bio || ""),
          location: String(payload.location || prev.location),
          languages:
            Array.isArray(payload.languages) && payload.languages.length > 0
              ? payload.languages
              : prev.languages,
          linkedinUrl: String(
            payload.linkedinUrl || mp?.linkedin_url || ""
          ),
          portfolioUrl: String(payload.portfolioUrl || ""),
          currentEmployer: String(
            payload.currentEmployer || mp?.current_employer || ""
          ),
          jobTitle: String(payload.jobTitle || mp?.job_title || ""),
          yearsOfExperience: Number(
            payload.yearsOfExperience ??
              mp?.years_of_experience ??
              prev.yearsOfExperience
          ),
          workExperiences:
            payloadExp && payloadExp.length > 0 ? payloadExp : dbExp,
          educationList:
            payloadEdu && payloadEdu.length > 0 ? payloadEdu : dbEdu,
          selectedDomains: Array.isArray(payload.selectedDomains)
            ? payload.selectedDomains
            : Array.isArray(mp?.domains)
            ? mp.domains
            : [],
          skills: Array.isArray(payload.skills) ? payload.skills : [],
          specialization: String(payload.specialization || ""),
          targetAudience: Array.isArray(payload.targetAudience)
            ? payload.targetAudience
            : prev.targetAudience,
          careerGoals: Array.isArray(payload.careerGoals)
            ? payload.careerGoals
            : prev.careerGoals,
          relevantExpertiseSummary: String(
            payload.relevantExpertiseSummary || ""
          ),
          selectedServices: Array.isArray(payload.selectedServices)
            ? (payload.selectedServices as ServiceCode[])
            : prev.selectedServices,
          verificationTrack:
            payload.verificationTrack === "alumni" ? "alumni" : "employed",
          workEmail: String(
            payload.workEmail || mp?.work_email || app?.work_email || ""
          ),
          idDocumentType: String(payload.idDocumentType || "pan"),
          idDocumentMasked: String(payload.idDocumentMasked || ""),
          inProgressAssessments:
            payload.inProgressAssessments &&
            typeof payload.inProgressAssessments === "object"
              ? payload.inProgressAssessments
              : {},
          timezone: String(payload.timezone || "Asia/Kolkata"),
          weeklyHours: Number(payload.weeklyHours ?? prev.weeklyHours),
          smartMatchOptIn:
            typeof payload.smartMatchOptIn === "boolean"
              ? payload.smartMatchOptIn
              : mp?.is_accepting_smart_match ?? true,
          availabilitySlots:
            dbSlots.length > 0
              ? dbSlots
              : Array.isArray(payload.availabilitySlots) &&
                payload.availabilitySlots.length > 0
              ? payload.availabilitySlots
              : prev.availabilitySlots,
          payoutMethod:
            payload.payoutMethod === "bank"
              ? "bank"
              : mp?.payout_method === "bank"
              ? "bank"
              : "upi",
          upiId: String(payload.upiId || mp?.upi_id || ""),
          accountNumber: String(
            payload.accountNumber || mp?.bank_account_number || ""
          ),
          ifscCode: String(payload.ifscCode || mp?.bank_ifsc || ""),
          acceptedSlaTerms: Boolean(
            payload.acceptedSlaTerms || Boolean(app?.submitted_at)
          ),
        }));

        if (Array.isArray(data?.draft?.completed_steps)) {
          setCompletedSteps(data.draft.completed_steps);
        }
        if (data?.draft?.last_saved_at) {
          setLastSavedAt(data.draft.last_saved_at);
          setSaveState("saved");
        }

        if (!preserveStep) {
          const stepParam = Number(searchParams.get("step"));
          if (
            Number.isInteger(stepParam) &&
            stepParam >= 1 &&
            stepParam <= 10
          ) {
            setStep(stepParam);
          } else if (prof?.onboarding_completed || app?.submitted_at) {
            setStep(10);
          } else if (data?.draft?.current_step) {
            setStep(
              Math.min(10, Math.max(1, Number(data.draft.current_step)))
            );
          }
        }
      } catch (err: unknown) {
        setLoadError(
          err instanceof Error ? err.message : "Failed to load onboarding state."
        );
      } finally {
        hydratedRef.current = true;
        setLoadingInitial(false);
      }
    },
    [searchParams]
  );

  React.useEffect(() => {
    if (authLoading || !user) return;
    void hydrateFromServer(false);
  }, [authLoading, user, hydrateFromServer]);

  const patchFormState = React.useCallback(
    (patch: Partial<OnboardingDraftFormState>) => {
      setFormState((prev) => ({ ...prev, ...patch }));
      setStepError(null);
      setNavNotice(null);
    },
    []
  );

  const persistDraft = React.useCallback(
    async (
      targetStep?: number,
      nextCompleted?: number[],
      overrideState?: OnboardingDraftFormState
    ) => {
      if (!hydratedRef.current) return;
      const activeState = overrideState || formState;
      setSaveState("saving");
      setSaveError(null);
      try {
        const res = await fetch("/api/mentor/onboarding/draft", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentStep: targetStep ?? step,
            completedSteps: nextCompleted ?? completedSteps,
            draftPayload: activeState,
            workExperiences: activeState.workExperiences,
            education: activeState.educationList,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Failed to save draft.");
        }
        setLastSavedAt(data.lastSavedAt || new Date().toISOString());
        setSaveState("saved");
      } catch (err: unknown) {
        setSaveState("error");
        setSaveError(err instanceof Error ? err.message : "Autosave failed");
      }
    },
    [formState, step, completedSteps]
  );

  // Debounced autosave to database on edits
  React.useEffect(() => {
    if (!hydratedRef.current) return;
    const timer = setTimeout(() => {
      void persistDraft();
    }, 1200);
    return () => clearTimeout(timer);
  }, [formState, persistDraft]);

  const syncAvailabilityToDb = React.useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    try {
      const res = await fetch("/api/mentor/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isAcceptingSmartMatch: formState.smartMatchOptIn,
          slots: formState.availabilitySlots.map((s) => ({
            day_of_week: s.day_of_week,
            start_time: s.start_time,
            end_time: s.end_time,
            is_active: s.is_active !== false,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          error: data?.error || "Failed to save availability slots.",
        };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error saving availability slots." };
    }
  }, [formState.availabilitySlots, formState.smartMatchOptIn]);

  const handleAddException = async (payload: {
    exceptionDate: string;
    exceptionType: "blocked" | "override";
    startTime?: string;
    endTime?: string;
    reason?: string;
  }) => {
    try {
      const res = await fetch("/api/mentor/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          error: data?.error || "Could not create exception.",
        };
      }
      await hydrateFromServer(true);
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error saving exception." };
    }
  };

  const handleDeleteException = async (exceptionId: string) => {
    const res = await fetch(
      `/api/mentor/availability?exceptionId=${encodeURIComponent(exceptionId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setAvailabilityExceptions((prev) =>
        prev.filter((e) => e.id !== exceptionId)
      );
    }
  };

  const validationCtx = React.useMemo(
    () => ({ workEmailVerified, uploadedDocs }),
    [workEmailVerified, uploadedDocs]
  );

  const highestUnlockedStep = React.useMemo(
    () =>
      Math.max(
        getHighestUnlockedStep(completedSteps),
        isOnboarded ? 10 : 1
      ),
    [completedSteps, isOnboarded]
  );

  const handleSelectStep = async (targetStep: number) => {
    setNavNotice(null);
    setStepError(null);

    if (targetStep === step) return;

    const isReachable =
      isOnboarded ||
      targetStep <= highestUnlockedStep ||
      completedSteps.includes(targetStep);

    if (!isReachable) {
      const blockingErr = validateOnboardingStep(step, formState, validationCtx);
      setNavNotice(
        blockingErr
          ? `Complete Step ${step} first: ${blockingErr}`
          : `Complete intermediate steps in order before jumping to Step ${targetStep}.`
      );
      return;
    }

    await persistDraft(targetStep, completedSteps);
    setStepDirection(targetStep >= step ? 1 : -1);
    setStep(targetStep);
  };

  const handleContinue = async () => {
    const err = validateOnboardingStep(step, formState, validationCtx);
    if (err) {
      setStepError(err);
      return;
    }
    setStepError(null);
    setNavNotice(null);

    // On Step 8, also commit weekly schedule cleanly to mentor_availability_slots
    if (step === 8) {
      const availRes = await syncAvailabilityToDb();
      if (!availRes.ok) {
        setStepError(availRes.error || "Unable to persist availability.");
        return;
      }
    }

    const nextCompleted = Array.from(new Set([...completedSteps, step]));
    const nextStep = Math.min(10, step + 1);
    setCompletedSteps(nextCompleted);
    setStepDirection(1);
    setStep(nextStep);
    await persistDraft(nextStep, nextCompleted);
  };

  const handleBack = async () => {
    setStepError(null);
    setNavNotice(null);
    const prevStep = Math.max(1, step - 1);
    setStepDirection(-1);
    setStep(prevStep);
    await persistDraft(prevStep, completedSteps);
  };

  const handleFinalSubmit = async () => {
    setSubmitError(null);
    for (let i = 1; i <= 10; i += 1) {
      const err = validateOnboardingStep(i, formState, validationCtx);
      if (err) {
        if (i !== 10) setStep(i);
        setSubmitError(`Step ${i}: ${err}`);
        return;
      }
    }

    setSubmitting(true);
    try {
      await syncAvailabilityToDb();
      const res = await fetch("/api/mentor/onboarding/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formState,
          education: formState.educationList,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Onboarding submission failed.");
      }

      setSubmitSuccessAppId(data?.result?.app_id || "Submitted");
      if (data?.application) setApplication(data.application);
      if (data?.mentorProfile?.verification_status) {
        setMentorVerificationStatus(data.mentorProfile.verification_status);
      }
      if (Array.isArray(data?.verificationEvents)) {
        setVerificationEvents(data.verificationEvents);
      }
      setCompletedSteps([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      setIsOnboarded(true);
      if (
        typeof window !== "undefined" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        void confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#6366F1", "#8B5CF6", "#10B981"],
        });
      }
      await refreshProfile();
      await hydrateFromServer(true);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not submit onboarding."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Projected monthly net earnings preview (strictly 80% of canonical list prices)
  const avgSelectedNetInr = React.useMemo(() => {
    const active = MVP_SERVICES_LIST.filter((s) =>
      formState.selectedServices.includes(s.code)
    );
    const list = active.length > 0 ? active : MVP_SERVICES_LIST;
    const totalNet = list.reduce(
      (sum, svc) =>
        sum +
        Math.round(
          calculateApprovedCommercialSplit(svc.listPricePaise).mentorNetPaise /
            100
        ),
      0
    );
    return Math.round(totalNet / list.length);
  }, [formState.selectedServices]);

  const projectedMonthlyInr = Math.round(
    formState.weeklyHours * 4 * avgSelectedNetInr
  );

  if (loadingInitial) {
    return (
      <div className="min-h-screen bg-[#fafafc] flex flex-col items-center justify-center p-6 text-[#171717]">
        <Loader2 className="w-8 h-8 animate-spin text-[#5145cd] mb-3" />
        <p className="text-xs font-mono text-[#66666f]">
          Loading 10-Step Mentor Onboarding Workspace...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fafafc] text-[#171717] pb-20">
      {/* Sticky Minimalist Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#e7e7eb]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <Link href="/" className="flex items-center gap-2 min-w-0">
              <div className="h-8 w-8 shrink-0 rounded-lg bg-[#5145cd] text-white flex items-center justify-center font-extrabold text-xs">
                DX
              </div>
              <span className="font-extrabold text-xs sm:text-sm tracking-tight truncate">
                DreamX Mentor Accreditation
              </span>
            </Link>
            <span className="hidden md:inline-flex shrink-0 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#f6f1ed] text-[#6b4c3b] border border-[#e7e7eb]">
              Step {step} of 10
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-xs shrink-0">
            {saveState === "saving" && (
              <span className="inline-flex items-center gap-1.5 text-[#5145cd] font-medium">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden sm:inline">Saving draft...</span>
              </span>
            )}
            {saveState === "saved" && (
              <span className="inline-flex items-center gap-1.5 text-[#16834a] font-medium">
                <CloudCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  Saved{" "}
                  {lastSavedAt
                    ? new Date(lastSavedAt).toLocaleTimeString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : ""}
                </span>
              </span>
            )}
            {saveState === "error" && (
              <button
                type="button"
                onClick={() => void persistDraft()}
                title={saveError || "Retry Save"}
                className="inline-flex items-center gap-1 text-rose-600 font-bold hover:underline whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Retry Save</span>
                <span className="sm:hidden">Retry</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void persistDraft()}
              className="rounded-xl border border-[#e7e7eb] bg-[#fafafc] px-2.5 sm:px-3 py-1.5 font-bold text-[#171717] hover:bg-zinc-100 whitespace-nowrap"
            >
              <span className="hidden sm:inline">Save Progress</span>
              <span className="sm:hidden">Save</span>
            </button>

            {isOnboarded && (
              <Link
                href="/mentor"
                className="inline-flex items-center gap-1 rounded-xl bg-[#171717] px-2.5 sm:px-3 py-1.5 font-bold text-white hover:bg-zinc-800 whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Mentor Console</span>
              </Link>
            )}
          </div>
        </div>
        {/* Animated Accreditation Progress Bar */}
        <div className="h-1 w-full bg-[#EEF2FF] overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]"
            initial={false}
            animate={{ width: `${Math.min(100, Math.max(10, (step / 10) * 100))}%` }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
          />
        </div>
      </header>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        {loadError && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="break-words">{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => void hydrateFromServer(true)}
              className="font-bold underline shrink-0"
            >
              Retry
            </button>
          </div>
        )}
        {saveState === "error" && saveError && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
              <span className="break-words">{saveError}</span>
            </div>
            <button
              type="button"
              onClick={() => void persistDraft()}
              className="font-bold underline shrink-0"
            >
              Retry save
            </button>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-6 lg:gap-8 items-start">
          {/* Desktop Vertical Sidebar + Mobile Compact Stepper */}
          <StepNavigation
            currentStep={step}
            completedSteps={completedSteps}
            highestUnlockedStep={highestUnlockedStep}
            isSubmitted={isOnboarded}
            onSelectStep={(sId) => void handleSelectStep(sId)}
            navNotice={navNotice}
          />

          {/* Center Active Step Card */}
          <main className="flex-1 min-w-0 w-full">
            <MotionCard
              disableSpotlight
              className="rounded-3xl bg-white border border-[#E2E8F0] p-6 sm:p-8 shadow-2xs space-y-6 overflow-hidden"
            >
              {stepError && (
                <div className="animate-shake flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{stepError}</span>
                </div>
              )}

              <AnimatePresence mode="wait" custom={stepDirection}>
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: stepDirection * 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: stepDirection * -18 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                >
              {step === 1 && (
                <Step1Introduction
                  state={formState}
                  userEmail={user?.email || ""}
                  onChange={patchFormState}
                  onSaveDraftNow={() => persistDraft(step, completedSteps)}
                  isSaving={saveState === "saving"}
                />
              )}

              {step === 2 && (
                <Step2WorkExperience
                  state={formState}
                  onChange={patchFormState}
                />
              )}

              {step === 3 && (
                <Step3Education
                  state={formState}
                  onChange={patchFormState}
                />
              )}

              {step === 4 && (
                <Step4Expertise
                  state={formState}
                  onChange={patchFormState}
                />
              )}

              {step === 5 && (
                <Step5Services
                  state={formState}
                  approvals={serviceApprovals}
                  assessments={assessments}
                  onChange={patchFormState}
                />
              )}

              {step === 6 && (
                <Step6Verification
                  state={formState}
                  workEmailVerified={workEmailVerified}
                  domainRecognized={domainRecognized}
                  uploadedDocs={uploadedDocs}
                  verificationEvents={verificationEvents}
                  application={application}
                  mentorVerificationStatus={mentorVerificationStatus}
                  onChange={patchFormState}
                  onWorkEmailVerified={(email, recognized) => {
                    setWorkEmailVerified(true);
                    setDomainRecognized(recognized);
                    patchFormState({ workEmail: email });
                  }}
                  onDocumentUploaded={(doc) => {
                    setUploadedDocs((prev) => [doc, ...prev]);
                  }}
                  onRefreshStatus={() => hydrateFromServer(true)}
                />
              )}

              {step === 7 && (
                <Step7Qualification
                  state={formState}
                  assessments={assessments}
                  appeals={appeals}
                  approvals={serviceApprovals}
                  onChange={patchFormState}
                  onRefreshAssessments={() => hydrateFromServer(true)}
                  onJumpToServices={() => void handleSelectStep(5)}
                />
              )}

              {step === 8 && (
                <Step8Availability
                  state={formState}
                  exceptions={availabilityExceptions}
                  onChange={patchFormState}
                  onSyncAvailabilityToDb={syncAvailabilityToDb}
                  onAddException={handleAddException}
                  onDeleteException={handleDeleteException}
                />
              )}

              {step === 9 && (
                <Step9Preview
                  state={formState}
                  approvals={serviceApprovals}
                  mentorVerificationStatus={mentorVerificationStatus}
                  workEmailVerified={workEmailVerified}
                />
              )}

              {step === 10 && (
                <Step10Submission
                  state={formState}
                  validationCtx={validationCtx}
                  application={application}
                  mentorVerificationStatus={mentorVerificationStatus}
                  serviceApprovals={serviceApprovals}
                  assessments={assessments}
                  verificationEvents={verificationEvents}
                  onChange={patchFormState}
                  onJumpToStep={(sId) => void handleSelectStep(sId)}
                  onSubmitOnboarding={handleFinalSubmit}
                  onRefreshStatus={() => hydrateFromServer(true)}
                  submitting={submitting}
                  submitError={submitError}
                  submitSuccessAppId={submitSuccessAppId}
                  isOnboarded={isOnboarded}
                />
              )}
                </motion.div>
              </AnimatePresence>

              {/* Persistent Step Footer Controls */}
              <div className="pt-5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => void handleBack()}
                  disabled={step === 1 || submitting}
                  className="tactile tactile-target inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-bold text-[#0F172A] hover:bg-[#F9F9FB] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void persistDraft(step, completedSteps)}
                    disabled={saveState === "saving"}
                    className="tactile tactile-target rounded-xl border border-[#E2E8F0] bg-[#F9F9FB] px-4 py-2.5 text-xs font-bold text-[#0F172A] hover:bg-slate-100 cursor-pointer"
                  >
                    Save Draft
                  </button>

                  {step < 10 && (
                    <button
                      type="button"
                      onClick={() => void handleContinue()}
                      className="tactile tactile-target inline-flex items-center gap-1.5 rounded-xl bg-[#6366F1] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#4F46E5] shadow-xs cursor-pointer"
                    >
                      <span>Save &amp; Continue</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </MotionCard>

            {/* Subtle Economic Summary Footer Strip */}
            <div className="mt-5 rounded-2xl border border-[#e7e7eb] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-4 flex-wrap">
                <div>
                  <span className="text-[#66666f]">Est. Monthly Yield: </span>
                  <strong className="text-[#5145cd]">
                    ₹{projectedMonthlyInr.toLocaleString("en-IN")}/mo
                  </strong>
                </div>
                <span className="text-[#e7e7eb] hidden sm:inline">|</span>
                <div>
                  <span className="text-[#66666f]">Commission Split: </span>
                  <strong>
                    {MENTOR_PAYOUT_PERCENT}% Net / {PLATFORM_COMMISSION_PERCENT}% Fee
                  </strong>
                </div>
                <span className="text-[#e7e7eb] hidden sm:inline">|</span>
                <span className="inline-flex items-center gap-1 text-[#66666f]">
                  <Clock className="h-3.5 w-3.5 text-[#5145cd]" /> 48h Report SLA
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#66666f]">
                <Lock className="h-3 w-3 text-[#16834a]" /> Auto-saved to Supabase
                ({MIN_MENTOR_YOE}+ YoE enforced)
              </span>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

export default function MentorOnboardingPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#fafafc] flex flex-col items-center justify-center p-6 text-[#171717]">
          <Loader2 className="w-8 h-8 animate-spin text-[#5145cd] mb-3" />
          <p className="text-xs font-mono text-[#66666f]">
            Initializing DreamX Onboarding...
          </p>
        </div>
      }
    >
      <MentorOnboardingWizard />
    </React.Suspense>
  );
}
