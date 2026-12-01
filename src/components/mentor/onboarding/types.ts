import type { ServiceCode } from "@/lib/supabase/types";
import { MIN_MENTOR_YOE } from "@/config";

export interface OnboardingStepMeta {
  id: number;
  key: string;
  title: string;
  shortLabel: string;
  subtitle: string;
  mandatory: boolean;
}

export const ONBOARDING_STEPS: readonly OnboardingStepMeta[] = [
  {
    id: 1,
    key: "intro",
    title: "Professional Introduction",
    shortLabel: "Introduction",
    subtitle: "Name, photo, headline, bio & links",
    mandatory: true,
  },
  {
    id: 2,
    key: "experience",
    title: "Work Experience",
    shortLabel: "Work Experience",
    subtitle: `Employers, roles, dates & ${MIN_MENTOR_YOE}+ YoE`,
    mandatory: true,
  },
  {
    id: 3,
    key: "education",
    title: "Education",
    shortLabel: "Education",
    subtitle: "Institutions, degrees & details",
    mandatory: false,
  },
  {
    id: 4,
    key: "expertise",
    title: "Expertise and Skills",
    shortLabel: "Expertise & Skills",
    subtitle: "Domains, skills, specialization & goals",
    mandatory: true,
  },
  {
    id: 5,
    key: "services",
    title: "Service Selection",
    shortLabel: "Services",
    subtitle: "MVP catalog, payouts & qualification state",
    mandatory: true,
  },
  {
    id: 6,
    key: "verification",
    title: "Professional Verification",
    shortLabel: "Verification",
    subtitle: "Work email OTP or documentary proof",
    mandatory: true,
  },
  {
    id: 7,
    key: "qualification",
    title: "AI Qualification",
    shortLabel: "AI Qualification",
    subtitle: "Service scenarios, scores & appeals",
    mandatory: false,
  },
  {
    id: 8,
    key: "availability",
    title: "Availability",
    shortLabel: "Availability",
    subtitle: "Weekly windows, timezone & exceptions",
    mandatory: true,
  },
  {
    id: 9,
    key: "preview",
    title: "Profile Preview",
    shortLabel: "Profile Preview",
    subtitle: "Verify candidate-facing profile view",
    mandatory: false,
  },
  {
    id: 10,
    key: "submission",
    title: "Submission & Activation Status",
    shortLabel: "Submission",
    subtitle: "Checklist, payout rails & submission",
    mandatory: true,
  },
] as const;

export interface WorkExperienceEntry {
  company_name: string;
  role_title: string;
  employment_type: string;
  start_date: string; // YYYY-MM
  end_date: string; // YYYY-MM
  is_current: boolean;
  description: string;
  relevant_expertise: string[];
}

export interface EducationEntry {
  institution_name: string;
  degree: string;
  field_of_study: string;
  graduation_date: string; // YYYY-MM or YYYY
  details: string;
}

export interface AvailabilitySlotEntry {
  id?: string;
  day_of_week: number;
  start_time: string; // HH:MM:SS
  end_time: string; // HH:MM:SS
  is_active?: boolean;
}

export interface AvailabilityExceptionEntry {
  id: string;
  exception_date: string;
  exception_type: "blocked" | "override";
  start_time: string | null;
  end_time: string | null;
  reason: string | null;
}

export interface UploadedVerificationDoc {
  id: string;
  document_category: string;
  document_type: string;
  original_file_name: string;
  mime_type?: string;
  file_size_bytes: number;
  masked_identifier?: string | null;
  status: string;
  reviewer_notes?: string | null;
  reviewed_at?: string | null;
  uploaded_at: string;
}

export interface VerificationEventEntry {
  id: string;
  actor_role: string;
  event_type: string;
  previous_status?: string | null;
  new_status?: string | null;
  notes?: string | null;
  created_at: string;
}

export interface ServiceApprovalRecord {
  id: string;
  service_code: ServiceCode;
  status: string;
  active_for_bookings: boolean;
  direct_booking_enabled: boolean;
  smart_match_enabled: boolean;
  reviewer_notes?: string | null;
  rejection_reason?: string | null;
  reviewed_at?: string | null;
}

export interface ServiceAssessmentRecord {
  id: string;
  service_code: ServiceCode;
  status: string;
  total_score: number | null;
  challenger_score: number | null;
  coaching_score: number | null;
  alignment_score: number | null;
  critical_gates_passed: boolean;
  attempt_number: number;
  next_eligible_retake_at?: string | null;
  completed_at?: string | null;
  evaluator_feedback?: {
    overallSummary?: string;
    challengerFeedback?: string;
    coachingFeedback?: string;
    alignmentFeedback?: string;
    strengths?: string[];
    improvements?: string[];
    criticalGateFailures?: string[];
  } | null;
}

export interface AssessmentAppealRecord {
  id: string;
  assessment_id: string;
  service_code: ServiceCode;
  reason: string;
  status: string;
  reviewer_notes?: string | null;
  created_at: string;
}

export interface ApplicationStatusRecord {
  id: string;
  status: string;
  submitted_at?: string | null;
  reviewer_notes?: string | null;
  more_info_requested_message?: string | null;
  rejection_reason?: string | null;
  work_email?: string | null;
  work_email_verified?: boolean | null;
}

export interface OnboardingDraftFormState {
  // Step 1
  fullName: string;
  phone: string;
  photoUrl: string;
  headline: string;
  bio: string;
  location: string;
  languages: string[];
  linkedinUrl: string;
  portfolioUrl: string;

  // Step 2
  currentEmployer: string;
  jobTitle: string;
  yearsOfExperience: number;
  workExperiences: WorkExperienceEntry[];

  // Step 3
  educationList: EducationEntry[];

  // Step 4
  selectedDomains: string[];
  skills: string[];
  specialization: string;
  targetAudience: string[];
  careerGoals: string[];
  relevantExpertiseSummary: string;

  // Step 5
  selectedServices: ServiceCode[];

  // Step 6
  verificationTrack: "employed" | "alumni";
  workEmail: string;
  idDocumentType: string;
  idDocumentMasked: string;

  // Step 7 (saved per-service transcripts for resume across refreshes)
  inProgressAssessments: Record<
    string,
    {
      currentIdx?: number;
      consentAccepted?: boolean;
      answers?: Record<string, string>;
      followUpQuestions?: Record<string, string>;
      followUpAnswers?: Record<string, string>;
    }
  >;

  // Step 8
  timezone: string;
  weeklyHours: number;
  smartMatchOptIn: boolean;
  availabilitySlots: AvailabilitySlotEntry[];

  // Step 10 (Nodal Payouts & SLA prior to submission)
  payoutMethod: "upi" | "bank";
  upiId: string;
  accountNumber: string;
  ifscCode: string;
  acceptedSlaTerms: boolean;
}

export interface StepValidationContext {
  workEmailVerified: boolean;
  uploadedDocs: UploadedVerificationDoc[];
}

export function validateOnboardingStep(
  stepId: number,
  state: OnboardingDraftFormState,
  ctx: StepValidationContext
): string | null {
  switch (stepId) {
    case 1: {
      if (!state.fullName.trim()) {
        return "Enter your full legal name.";
      }
      if (!state.headline.trim() || state.headline.trim().length < 6) {
        return "Add a concise professional headline (at least 6 characters).";
      }
      if (!state.bio.trim() || state.bio.trim().length < 25) {
        return "Write a short professional introduction (at least 25 characters).";
      }
      if (!state.location.trim()) {
        return "Specify your city / country location.";
      }
      if (state.languages.length === 0) {
        return "Select at least one mentoring language.";
      }
      return null;
    }
    case 2: {
      const hasRole = state.workExperiences.some(
        (w) => w.company_name.trim() && w.role_title.trim()
      );
      if (!hasRole) {
        return "Add at least one work experience entry with company and position.";
      }
      if (state.yearsOfExperience < MIN_MENTOR_YOE) {
        return `DreamX enforces a strict ${MIN_MENTOR_YOE}+ Years of Experience requirement.`;
      }
      return null;
    }
    case 3:
      return null; // Education recommended but flexible for self-taught engineers
    case 4: {
      if (state.selectedDomains.length === 0) {
        return "Select at least one domain.";
      }
      if (state.skills.length === 0) {
        return "Add at least one technical or career mentoring skill.";
      }
      if (!state.specialization.trim()) {
        return "Enter your primary specialization.";
      }
      return null;
    }
    case 5: {
      if (state.selectedServices.length === 0) {
        return "Select at least one MVP service to offer on DreamX.";
      }
      return null;
    }
    case 6: {
      if (state.verificationTrack === "employed" && !ctx.workEmailVerified) {
        return "Verify your corporate work email via 6-digit OTP, or switch to Documentary Proof.";
      }
      if (
        state.verificationTrack === "alumni" &&
        !ctx.uploadedDocs.some((d) => d.document_category === "work_proof")
      ) {
        return "Upload at least one employment proof document (PDF, JPG, or PNG).";
      }
      return null;
    }
    case 7:
      return null; // AI Qualification can be completed right here or after submission in Mentor Console
    case 8: {
      if (state.availabilitySlots.length === 0) {
        return "Add at least one recurring weekly mentoring time slot.";
      }
      const invalidSlot = state.availabilitySlots.some(
        (s) => !s.start_time || !s.end_time || s.start_time >= s.end_time
      );
      if (invalidSlot) {
        return "Ensure every weekly slot end time is after its start time.";
      }
      return null;
    }
    case 9:
      return null;
    case 10: {
      if (state.payoutMethod === "upi" && !state.upiId.includes("@")) {
        return "Enter a valid UPI VPA address (e.g., yourname@okaxis).";
      }
      if (
        state.payoutMethod === "bank" &&
        (!state.accountNumber.trim() || !state.ifscCode.trim())
      ) {
        return "Enter both bank account number and IFSC code.";
      }
      if (!state.acceptedSlaTerms) {
        return "Accept the 48-hour report SLA and 80% net payout terms.";
      }
      return null;
    }
    default:
      return null;
  }
}

export function getHighestUnlockedStep(completedSteps: number[]): number {
  if (completedSteps.length === 0) return 1;
  const maxDone = Math.max(...completedSteps);
  return Math.min(10, maxDone + 1);
}
