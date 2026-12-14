"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { createClient } from "@/lib/supabase/client";
import { launchRazorpayCheckout } from "@/lib/payments/razorpay-client";
import {
  LayoutDashboard,
  Compass,
  BookOpen,
  Calendar,
  BarChart3,
  Map,
  FileCheck,
  CreditCard,
  Settings,
  Search,
  Bell,
  HelpCircle,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCheck,
  Palette,
  Users,
  ShieldCheck,
  UserCheck,
  LogOut,
  Gift,
} from "lucide-react";

import { FlowingGradientBackground, CanvasMode, ColorTelemetry } from "../mentor/FlowingGradientBackground";
import { StudentModal } from "./ui/StudentModal";
import { StudentBookingModal, BookingConfirmationPayload } from "./modals/StudentBookingModal";
import { StudentOnboardingModal } from "./modals/StudentOnboardingModal";
import { PageTransition } from "@/components/ui/motion";

import { StudentOverviewView } from "./views/StudentOverviewView";
import { StudentDiscoverView } from "./views/StudentDiscoverView";
import { StudentServicesView } from "./views/StudentServicesView";
import { StudentBookingsView } from "./views/StudentBookingsView";
import { StudentReadinessView } from "./views/StudentReadinessView";
import { StudentJourneyView } from "./views/StudentJourneyView";
import { StudentReportsView } from "./views/StudentReportsView";
import { StudentMembershipView } from "./views/StudentMembershipView";
import { StudentReferralsView } from "./views/StudentReferralsView";
import { StudentSettingsView } from "./views/StudentSettingsView";
import { StudentPrivacyView } from "./views/StudentPrivacyView";

import {
  StudentProfileData,
  CandidateSegment,
  ReadinessDimension,
  ReadinessHistoryEntry,
  StudentBooking,
  StudentReport,
  JourneyStage,
  VoluntaryOutcome,
  MembershipData,
  StudentNotification,
  CareerJourneyTask,
  SEED_STUDENT_PROFILE,
  SEED_DIMENSIONS,
  SEED_JOURNEY_STAGES,
  SEED_MEMBERSHIP,
  SERVICES_CATALOGUE,
  getServiceById,
  calculateReadinessScore,
  MEMBERSHIP_TIERS,
  formatPaise,
} from "./types";

export interface StudentPortalShellProps {
  initialTab?: string;
  onSwitchToMentorPortal?: () => void;
}

interface ToastMessage {
  id: string;
  tone: "success" | "info" | "warning" | "danger";
  title: string;
  detail?: string;
}

function mapDbSegmentToUi(s?: string | null): CandidateSegment {
  if (s === "student" || s === "Student") return "Student";
  if (s === "fresh_graduate" || s === "Fresh graduate") return "Fresh graduate";
  if (s === "career_switcher" || s === "Career switcher") return "Career switcher";
  return "Early-career professional";
}

function mapUiSegmentToDb(s?: CandidateSegment | null): "student" | "fresh_graduate" | "early_career" | "career_switcher" {
  if (s === "Student") return "student";
  if (s === "Fresh graduate") return "fresh_graduate";
  if (s === "Career switcher") return "career_switcher";
  return "early_career";
}

export function StudentPortalShell({
  initialTab = "overview",
  onSwitchToMentorPortal,
}: StudentPortalShellProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, logout } = useAuth();

  const tabParam = searchParams.get("tab") || initialTab;
  const [activeTab, setActiveTab] = React.useState<string>(tabParam);
  const [recordFocusId, setRecordFocusId] = React.useState<string | undefined>(undefined);

  // Layout & UI States
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState<boolean>(false);
  const [searchModalOpen, setSearchModalOpen] = React.useState<boolean>(false);
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [notificationsOpen, setNotificationsOpen] = React.useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState<boolean>(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = React.useState<boolean>(false);
  const [trustGuideOpen, setTrustGuideOpen] = React.useState<boolean>(false);
  const [onboardingOpen, setOnboardingOpen] = React.useState<boolean>(false);

  // Booking Modal State
  const [bookingModalState, setBookingModalState] = React.useState<{
    open: boolean;
    serviceId: string | null;
    mentorSlug?: string;
  }>({ open: false, serviceId: null });

  // Ambient Canvas Mode
  const [ambientMode, setAmbientMode] = React.useState<CanvasMode>("vibrant");
  const [colorTelemetry, setColorTelemetry] = React.useState<ColorTelemetry>({
    huePrimary: 245,
    hueSecondary: 198,
    xPct: 35,
    yPct: 30,
  });

  // Core Student State
  const [profile, setProfile] = React.useState<StudentProfileData>(() => {
    if (user?.email) {
      const parts = (user.name || user.email.split("@")[0]).split(" ");
      return {
        ...SEED_STUDENT_PROFILE,
        firstName: parts[0] || SEED_STUDENT_PROFILE.firstName,
        lastName: parts.slice(1).join(" ") || SEED_STUDENT_PROFILE.lastName,
        email: user.email,
      };
    }
    return SEED_STUDENT_PROFILE;
  });

  const supabase = React.useMemo(() => createClient(), []);

  const [dimensions, setDimensions] = React.useState<ReadinessDimension[]>(SEED_DIMENSIONS);
  const [history, setHistory] = React.useState<ReadinessHistoryEntry[]>([]);
  const [bookings, setBookings] = React.useState<StudentBooking[]>([]);
  const [reports, setReports] = React.useState<StudentReport[]>([]);
  const [journeyTasks, setJourneyTasks] = React.useState<CareerJourneyTask[]>([]);
  const [voluntaryOutcomes, setVoluntaryOutcomes] = React.useState<VoluntaryOutcome[]>([]);
  const [membership, setMembership] = React.useState<MembershipData>(SEED_MEMBERSHIP);
  const [bundleServiceIds, setBundleServiceIds] = React.useState<string[]>([]);
  const [notifications, setNotifications] = React.useState<StudentNotification[]>([]);
  const [publicMentors, setPublicMentors] = React.useState<
    Array<{ id: string; slug: string; name: string; headline: string }>
  >([]);
  const [toasts, setToasts] = React.useState<ToastMessage[]>([]);
  const [referralStrip, setReferralStrip] = React.useState<{
    walletBalancePaise: number;
    unscratchedCount: number;
    comebackCreditPaise: number;
    comebackDaysLeft: number | null;
  }>({
    walletBalancePaise: 0,
    unscratchedCount: 0,
    comebackCreditPaise: 0,
    comebackDaysLeft: null,
  });

  const refreshReferralSummary = React.useCallback(async () => {
    try {
      const res = await fetch("/api/referrals/me", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (!json?.success) return;
      const ledger = (json.walletLedger || []) as Array<{
        entry_type?: string;
        remaining_paise?: number;
        expires_at?: string | null;
        is_expired?: boolean;
      }>;
      const activeComeback = ledger.find(
        (l) =>
          l.entry_type === "inactivity_comeback_drop" &&
          Number(l.remaining_paise || 0) > 0 &&
          !l.is_expired
      );
      const comebackDaysLeft = activeComeback?.expires_at
        ? Math.max(
            0,
            Math.ceil(
              (new Date(activeComeback.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
            )
          )
        : null;
      setReferralStrip({
        walletBalancePaise: Number(json.walletBalancePaise || 0),
        unscratchedCount: Number(json.stats?.unscratchedCount || 0),
        comebackCreditPaise: Number(activeComeback?.remaining_paise || 0),
        comebackDaysLeft,
      });
    } catch {
      // Non-blocking referral summary hydration
    }
  }, []);

  React.useEffect(() => {
    if (user?.id) {
      void refreshReferralSummary();
    }
  }, [user?.id, refreshReferralSummary]);

  const reloadStudentPortal = React.useCallback(async () => {
    if (!user?.id) return;
    const currentUserId = user.id;

    try {
      const [
        profileRes,
        bookingsRes,
        counterpartsRes,
        feedbackRes,
        reportsRes,
        assessmentsRes,
        journeyRes,
        notifRes,
        membershipRes,
        directoryRes,
        refundsRes,
        smartMatchRes,
        prepBriefsRes,
      ] = await Promise.all([
        fetch("/api/student/profile", { cache: "no-store" }),
        supabase
          .from("bookings")
          .select("*")
          .eq("student_id", currentUserId)
          .order("created_at", { ascending: false }),
        supabase.rpc("get_booking_counterpart_profiles"),
        supabase
          .from("session_feedback")
          .select("booking_id")
          .eq("student_id", currentUserId),
        supabase
          .from("session_reports")
          .select("*")
          .eq("student_id", currentUserId)
          .neq("report_status", "draft")
          .order("submitted_at", { ascending: false }),
        supabase
          .from("readiness_assessments")
          .select("*")
          .eq("user_id", currentUserId)
          .order("created_at", { ascending: false }),
        fetch("/api/student/journey", { cache: "no-store" }),
        fetch("/api/student/notifications", { cache: "no-store" }),
        supabase.rpc("get_user_membership", { p_user_id: currentUserId }),
        supabase.rpc("get_public_mentor_directory"),
        supabase.from("refunds").select("*").order("created_at", { ascending: false }),
        supabase
          .from("smart_match_requests")
          .select("*")
          .eq("student_id", currentUserId)
          .order("created_at", { ascending: false }),
        supabase
          .from("booking_prep_briefs" as never)
          .select("*")
          .eq("student_id", currentUserId),
      ]);

      // 1. Hydrate Student Profile (profiles + student_profiles)
      let resolvedSegment: StudentProfileData["segment"] = "Student";
      let resolvedTargetRole = "";
      if (profileRes.ok) {
        const pJson = await profileRes.json();
        const dbProfile = pJson.profile || {};
        const sp = pJson.studentProfile || {};
        const fullNameStr = dbProfile.full_name || user.name || user.email?.split("@")[0] || "";
        const names = fullNameStr.trim().split(/\s+/);
        const edu = (sp.education || {}) as Record<string, string>;
        resolvedSegment = mapDbSegmentToUi(sp.career_stage || dbProfile.segment);
        resolvedTargetRole = sp.target_role || dbProfile.target_role || "";

        setProfile((prev) => ({
          ...prev,
          firstName: names[0] || prev.firstName,
          lastName: names.slice(1).join(" ") || "",
          email: dbProfile.email || user.email || prev.email,
          phone: dbProfile.phone || "",
          location: sp.location || "",
          segment: resolvedSegment,
          targetRole: resolvedTargetRole,
          targetDomain: sp.target_domain || dbProfile.target_role || "Backend & Distributed Systems",
          targetCompanyTier: sp.target_company_tier || dbProfile.target_company_tier || "",
          targetCtcLakhs: sp.target_ctc_lakhs ?? null,
          collegeOrCompany: sp.college_or_company || "",
          education: {
            degree: edu.degree || "",
            institution: edu.institution || "",
            fieldOfStudy: edu.fieldOfStudy || "",
            graduationYear: edu.graduationYear || "",
          },
          careerGoals: Array.isArray(sp.career_goals) ? sp.career_goals : [],
          skills: Array.isArray(sp.skills) ? sp.skills : [],
          interests: Array.isArray(sp.interests) ? sp.interests : [],
          primaryChallenge: sp.primary_challenge || "",
          resumeUrl: sp.resume_url || null,
          resumeFileName: sp.resume_file_name || null,
          resumeUploadedAt: sp.resume_url ? "Stored securely" : null,
          linkedinUrl: sp.linkedin_url || dbProfile.linkedin_url || "",
          linkedInUrl: sp.linkedin_url || dbProfile.linkedin_url || "",
          portfolioUrl: sp.portfolio_url || dbProfile.github_url || "",
          portfolioNotApplicable: Boolean(sp.portfolio_not_applicable),
          onboardingCompleted: Boolean(dbProfile.onboarding_completed),
          privacySettings: sp.privacy_settings || {
            share_resume_with_booked_mentors: true,
            profile_visibility: "private",
          },
        }));
      }

      // 2. Counterpart mentors & reports map
      const counterpartByBooking = new globalThis.Map<
        string,
        {
          full_name: string;
          slug: string | null;
          employer: string | null;
          job_title: string | null;
          verification_status: string | null;
        }
      >();
      if (Array.isArray(counterpartsRes.data)) {
        for (const cp of counterpartsRes.data) {
          counterpartByBooking.set(cp.booking_id, cp);
        }
      }

      const reviewedBookingIds = new Set<string>(
        (feedbackRes.data || []).map((f) => f.booking_id)
      );

      const reportByBooking = new globalThis.Map<string, NonNullable<typeof reportsRes.data>[number]>();
      for (const rep of reportsRes.data || []) {
        if (!reportByBooking.has(rep.booking_id)) {
          reportByBooking.set(rep.booking_id, rep);
        }
      }

      const refundByBooking = new globalThis.Map<string, NonNullable<typeof refundsRes.data>[number]>();
      const refundByRequest = new globalThis.Map<string, NonNullable<typeof refundsRes.data>[number]>();
      for (const rf of refundsRes.data || []) {
        if (rf.booking_id && !refundByBooking.has(rf.booking_id)) {
          refundByBooking.set(rf.booking_id, rf);
        }
        if (rf.request_id && !refundByRequest.has(rf.request_id)) {
          refundByRequest.set(rf.request_id, rf);
        }
      }

      const smartMatchByBooking = new globalThis.Map<string, NonNullable<typeof smartMatchRes.data>[number]>();
      const unmatchedSmartMatches: NonNullable<typeof smartMatchRes.data> = [];
      for (const sm of smartMatchRes.data || []) {
        if (sm.matched_booking_id && !smartMatchByBooking.has(sm.matched_booking_id)) {
          smartMatchByBooking.set(sm.matched_booking_id, sm);
        } else if (!sm.matched_booking_id) {
          unmatchedSmartMatches.push(sm);
        }
      }

      // 3. Hydrate Real Bookings
      const prepBriefRows = (prepBriefsRes?.data || []) as Array<Record<string, unknown>>;
      const prepBriefByBooking = new globalThis.Map<string, Record<string, unknown>>();
      for (const pb of prepBriefRows) {
        if (pb.booking_id) prepBriefByBooking.set(String(pb.booking_id), pb);
      }

      const rawBookings = bookingsRes.data || [];
      const nowMs = Date.now();
      const mappedBookings: StudentBooking[] = rawBookings.map((b) => {
        const svc = getServiceById(b.service_code);
        const cp = counterpartByBooking.get(b.id);
        const matchedReport = reportByBooking.get(b.id);
        const matchedRefund = refundByBooking.get(b.id);
        const matchedSmartMatch = smartMatchByBooking.get(b.id);
        const bExt = b as Record<string, unknown>;
        const startDate = b.session_start ? new Date(b.session_start) : null;
        const hoursUntil = startDate ? (startDate.getTime() - nowMs) / 3600000 : undefined;
        const isHeld = b.status === "held" && b.payment_status === "unpaid";

        const cancelledByRole = (bExt.cancelled_by_role as string | null) ?? null;
        const cancellationOutcome = (bExt.cancellation_outcome as string | null) ?? null;
        const cancellationReason = (bExt.cancellation_reason as string | null) ?? null;
        const rescheduleCount = Number(bExt.reschedule_count ?? 0);
        const rescheduledAt = (bExt.rescheduled_at as string | null) ?? null;
        const originalSessionStartIso = (bExt.original_session_start as string | null) ?? null;

        const isMentorCancelledChoicePending =
          b.status === "cancelled" &&
          cancelledByRole === "mentor" &&
          cancellationOutcome === "mentor_cancelled_choice_pending";

        const uiStatus: StudentBooking["status"] =
          b.status === "in_progress"
            ? "Ready to Join"
            : isMentorCancelledChoicePending || isHeld
            ? "Needs Decision"
            : b.status === "confirmed"
            ? "Upcoming"
            : b.status === "completed"
            ? "Completed"
            : b.status === "cancelled" || b.status === "refunded"
            ? "Cancelled"
            : "Upcoming";

        const uiPaymentStatus: StudentBooking["paymentStatus"] =
          matchedRefund?.status === "completed"
            ? "Refund Completed"
            : matchedRefund && (matchedRefund.status === "initiated" || matchedRefund.status === "processing")
            ? "Refund Initiated"
            : cancellationOutcome === "mentor_cancelled_refunded" ||
              cancellationOutcome === "student_cancelled_full_refund" ||
              cancellationOutcome === "admin_cancelled_full_refund" ||
              b.payment_status === "refunded"
            ? "Refund Initiated"
            : b.payment_status === "captured"
            ? "Payment Verified"
            : "Payment Pending";

        const matchedBrief = prepBriefByBooking.get(b.id);
        const briefStatus =
          (matchedBrief?.status as "pending" | "submitted" | "exception_approved" | undefined) ??
          "pending";
        const briefAllowed =
          briefStatus === "submitted" || briefStatus === "exception_approved";

        return {
          id: b.id,
          bookingRef: b.booking_ref,
          serviceId: b.service_code,
          mode: b.booking_ref.includes("SM") ? "Smart Match" : "Direct",
          smartMatchRequestId: matchedSmartMatch?.id,
          smartMatchStage: matchedSmartMatch?.status,
          mentorId: b.mentor_id,
          mentorName:
            cp?.full_name ||
            (cp?.employer ? `${cp.job_title || "Mentor"} @ ${cp.employer}` : "Verified Mentor"),
          mentorSlug: cp?.slug || b.mentor_id,
          mentorVerificationLabel:
            cp?.verification_status === "approved" ? "Verified Mentor" : "DreamX Mentor",
          dateLabel: startDate
            ? startDate.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
                timeZone: "Asia/Kolkata",
              })
            : "To Be Scheduled",
          timeLabel: startDate
            ? `${startDate.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Asia/Kolkata",
              })} IST`
            : "Flexible",
          durationMinutes: b.duration_minutes || svc.durationMinutes,
          status: uiStatus,
          rawStatus: b.status,
          isHeld,
          holdExpiresAt: b.hold_expires_at || undefined,
          sessionStartIso: b.session_start,
          rescheduleCount,
          rescheduledAt,
          originalSessionStartIso,
          cancelledByRole,
          cancellationOutcome,
          cancellationReason,
          refundTracking: matchedRefund
            ? {
                id: matchedRefund.id,
                amountPaise: matchedRefund.amount_paise,
                status: matchedRefund.status,
                providerRefundId: matchedRefund.provider_refund_id,
                refundArn: matchedRefund.refund_arn,
                reason: matchedRefund.reason,
                createdAt: matchedRefund.created_at,
                updatedAt: matchedRefund.updated_at,
              }
            : null,
          hasReviewed: reviewedBookingIds.has(b.id),
          listedPricePaise: svc.listPricePaise,
          appliedDiscountLabel:
            ((smartMatchByBooking.get(b.id) as Record<string, unknown> | undefined)?.pricing_mode ===
            "custom_offer"
              ? "Custom Offer Escrow"
              : b.amount_paise < svc.listPricePaise
              ? "Membership / Applied Discount"
              : "Standard Fee"),
          discountPaise: Math.max(0, svc.listPricePaise - b.amount_paise),
          finalPaidPaise: b.amount_paise || svc.listPricePaise,
          pricingMode:
            (smartMatchByBooking.get(b.id) as Record<string, unknown> | undefined)?.pricing_mode ===
            "custom_offer"
              ? "custom_offer"
              : "fixed",
          issueSummary:
            ((smartMatchByBooking.get(b.id) as Record<string, unknown> | undefined)
              ?.issue_summary as string | null) ??
            b.pre_session_notes ??
            null,
          paymentStatus: uiPaymentStatus,
          hoursUntilSession: hoursUntil,
          prepBriefStatus: briefStatus,
          prepBrief: matchedBrief
            ? {
                targetRole: String(matchedBrief.target_role || ""),
                topQuestions: Array.isArray(matchedBrief.top_questions)
                  ? (matchedBrief.top_questions as string[])
                  : [],
                serviceSpecificAnswers:
                  (matchedBrief.service_specific_answers as Record<string, string>) || {},
                sharedArtifactIds: Array.isArray(matchedBrief.shared_artifact_ids)
                  ? (matchedBrief.shared_artifact_ids as string[])
                  : [],
                status: String(matchedBrief.status || "pending"),
                exceptionReason: (matchedBrief.exception_reason as string | null) || null,
              }
            : null,
          joinPermittedByServer:
            ["confirmed", "in_progress"].includes(b.status) && briefAllowed,
          meetingUrl: b.meeting_url || undefined,
          isAnonymousMode: Boolean(bExt.is_anonymous_mode),
          candidateAlias: (bExt.candidate_alias as string | null) ?? null,
          reportStatus: matchedReport
            ? "Report delivered"
            : b.status === "completed"
            ? "Report pending (48h SLA)"
            : b.status === "cancelled" || b.status === "refunded"
            ? "Not applicable"
            : "Awaiting session",
          reportId: matchedReport?.id,
          timeline: [
            {
              timestamp: new Date(b.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
              label: isHeld
                ? `Slot temporarily held until ${
                    b.hold_expires_at
                      ? new Date(b.hold_expires_at).toLocaleTimeString("en-IN", {
                          timeZone: "Asia/Kolkata",
                        })
                      : "expiry"
                  }`
                : b.payment_status === "captured"
                ? `Payment captured (${formatPaise(b.amount_paise)}) & escrow active`
                : `Booking status: ${b.status}`,
            },
          ],
        };
      });

      const pendingSmartMatchBookings: StudentBooking[] = unmatchedSmartMatches.map((sm) => {
        const svc = getServiceById(sm.service_code);
        const smExt = sm as Record<string, unknown>;
        const smRefund = refundByRequest.get(sm.id);
        const isTimedOut = sm.status === "timeout_fallback";
        const isCancelledOrRefunded = sm.status === "cancelled" || sm.status === "refunded";
        const rawWins = Array.isArray(sm.preferred_windows)
          ? (sm.preferred_windows as Array<unknown>).map((w) =>
              typeof w === "string" ? w : String((w as Record<string, unknown>)?.label || "")
            )
          : [];
        const pricingMode = smExt.pricing_mode === "custom_offer" ? "custom_offer" : "fixed";
        const issueSummary = (smExt.issue_summary as string | null) ?? sm.pre_session_notes ?? null;
        const catalogPaise = Number(smExt.catalog_price_paise || svc.listPricePaise);

        return {
          id: sm.id,
          bookingRef: sm.request_ref,
          serviceId: sm.service_code,
          mode: "Smart Match",
          smartMatchRequestId: sm.id,
          smartMatchStage: sm.status,
          smartMatchTimeoutAt: sm.timeout_at,
          preferredWindows: rawWins.filter(Boolean),
          mentorName: "Awaiting Verified Mentor Acceptance",
          mentorVerificationLabel:
            sm.current_wave === 2 ? "Wave 2 Active" : "Wave 1 Active",
          dateLabel: rawWins[0]?.split(" · ")[0] || "Preferred IST Window",
          timeLabel: rawWins[0]?.split(" · ")[1] || `${rawWins.length || 1} window(s)`,
          durationMinutes: svc.durationMinutes,
          status: isTimedOut
            ? "Needs Decision"
            : isCancelledOrRefunded
            ? "Cancelled"
            : "Smart Match In Progress",
          rawStatus: `sm_${sm.status}`,
          pricingMode,
          issueSummary,
          listedPricePaise: catalogPaise,
          appliedDiscountLabel:
            pricingMode === "custom_offer" ? "Custom Offer Escrow" : "Smart Match Standard",
          discountPaise: Math.max(0, catalogPaise - sm.amount_paise),
          finalPaidPaise: sm.amount_paise,
          paymentStatus:
            smRefund?.status === "completed" || sm.status === "refunded"
              ? "Refund Completed"
              : smRefund || sm.status === "cancelled"
              ? "Refund Initiated"
              : "Payment Verified",
          refundTracking: smRefund
            ? {
                id: smRefund.id,
                amountPaise: smRefund.amount_paise,
                status: smRefund.status,
                providerRefundId: smRefund.provider_refund_id,
                refundArn: smRefund.refund_arn,
                reason: smRefund.reason,
                createdAt: smRefund.created_at,
                updatedAt: smRefund.updated_at,
              }
            : null,
          joinPermittedByServer: false,
          reportStatus: isCancelledOrRefunded ? "Not applicable" : "Awaiting session",
          timeline: [
            {
              timestamp: new Date(sm.created_at).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              }),
              label:
                pricingMode === "custom_offer"
                  ? `Custom offer (${formatPaise(sm.amount_paise)}) placed in DreamX Escrow • Wave ${sm.current_wave} dispatched`
                  : `Smart Match (${formatPaise(sm.amount_paise)}) placed in DreamX Escrow`,
            },
          ],
        };
      });

      setBookings([...pendingSmartMatchBookings, ...mappedBookings]);

      // 4. Hydrate Real Deliverable Reports
      const mappedReports: StudentReport[] = (reportsRes.data || []).map((rep) => {
        const bookingMatch = rawBookings.find((b) => b.id === rep.booking_id);
        const cp = counterpartByBooking.get(rep.booking_id);
        const svc = getServiceById(rep.service_code);
        const rawRubric = (rep.rubric_scores || {}) as Record<string, unknown>;
        const rubricScores = Object.entries(rawRubric).map(([key, val], idx) => {
          if (typeof val === "number") {
            return {
              criterionId: `c-${idx + 1}`,
              label: key.replace(/_/g, " "),
              rating: val,
              observation: "Mentor session rubric evaluation.",
            };
          }
          const obj = (val || {}) as Record<string, unknown>;
          return {
            criterionId: `c-${idx + 1}`,
            label: String(obj.label || key.replace(/_/g, " ")),
            rating: Number(obj.score || obj.rating || 4),
            observation: String(obj.observation || obj.notes || "Evaluated during 1:1 session."),
          };
        });
        const rawActions = Array.isArray(rep.action_items) ? rep.action_items : [];
        const actionPlan = rawActions.map((act, idx) => {
          if (typeof act === "string") {
            return {
              id: `act-${idx + 1}`,
              action: act,
              priority: "High" as const,
              timeframe: "Within 7 days",
            };
          }
          const obj = (act || {}) as Record<string, unknown>;
          return {
            id: `act-${idx + 1}`,
            action: String(obj.task || obj.action || obj.title || "Action item"),
            priority: "High" as const,
            timeframe: String(obj.due_in || obj.timeframe || "Within 7 days"),
          };
        });

        return {
          id: rep.id,
          bookingId: rep.booking_id,
          bookingRef: bookingMatch?.booking_ref || rep.booking_id.slice(0, 8),
          serviceId: rep.service_code,
          studentName: user.name || "DreamX Candidate",
          studentSegment: resolvedSegment,
          targetRole: resolvedTargetRole || svc.name,
          sessionDate: rep.submitted_at
            ? new Date(rep.submitted_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })
            : new Date(rep.created_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }),
          status: "Report delivered",
          slaRemainingLabel: rep.is_late ? "Delivered (>48h SLA)" : "Delivered within 48h SLA",
          assessmentPurpose: `${svc.id} — ${svc.deliverableName}`,
          summary: rep.summary_notes || "Mentor structured deliverable submitted.",
          rubricScores,
          dimensionObservations: [],
          strengths: rep.strengths || [],
          improvementAreas: rep.growth_areas || [],
          actionPlan,
          suggestedNextSteps: [],
          assessmentLimitations:
            "Evaluated from artifacts and live discussion during the scheduled 1:1 session.",
          versions: [
            {
              version: `v${rep.version || 1}.0`,
              createdAt: new Date(rep.submitted_at || rep.created_at).toLocaleDateString("en-IN"),
              authorName: cp?.full_name || "Accredited Mentor",
              changeNote: "Verified deliverable submission",
            },
          ],
          verdict: ((rep as Record<string, unknown>).verdict as StudentReport["verdict"]) || null,
          verdictRationale: ((rep as Record<string, unknown>).verdict_rationale as string | null) || null,
          weaknessesJson: Array.isArray((rep as Record<string, unknown>).weaknesses_json)
            ? ((rep as Record<string, unknown>).weaknesses_json as StudentReport["weaknessesJson"])
            : [],
        };
      });
      setReports(mappedReports);

      // 5. Hydrate Readiness Assessments cleanly (zero synthetic defaults)
      const assessments = assessmentsRes.data || [];
      if (assessments.length > 0) {
        const latest = assessments[0];
        const dimScores = (latest.dimension_scores || {}) as Record<string, unknown>;
        const notesMap = (dimScores._notes || {}) as Record<string, string>;
        const portfolioNA = Boolean(dimScores._portfolioNA);
        setProfile((p) => ({ ...p, portfolioNotApplicable: portfolioNA }));
        setDimensions(
          SEED_DIMENSIONS.map((d, idx) => {
            const rawVal = dimScores[String(idx + 1)];
            const num = typeof rawVal === "number" ? rawVal : null;
            return {
              ...d,
              score: num,
              notApplicable: d.dimension === "Portfolio" ? portfolioNA : false,
              status:
                d.dimension === "Portfolio" && portfolioNA
                  ? "Not Applicable"
                  : num !== null
                  ? latest.assessor_id
                    ? "Mentor Verified"
                    : "Baseline Self-Report"
                  : "Not Assessed",
              assessorLabel:
                num !== null
                  ? latest.assessor_id
                    ? "Mentor Assessment"
                    : "Student Self-Calibration"
                  : "Unassessed",
              lastUpdated: new Date(latest.created_at).toLocaleDateString("en-IN"),
              evidenceSummary:
                notesMap[d.dimension] ||
                (num !== null ? "Recorded on Readiness Matrix" : "No assessment completed yet."),
            };
          })
        );
        setHistory(
          assessments.map((a) => {
            const ds = (a.dimension_scores || {}) as Record<string, unknown>;
            return {
              id: a.id,
              date: new Date(a.created_at).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              }),
              score: Number(a.overall_score),
              assessedCount: Number(a.evidence_coverage || 0),
              applicableCount: ds._portfolioNA ? 7 : 8,
              triggerNote: String(ds._triggerNote || "Readiness Assessment Snapshot"),
              rubricVersion: a.rubric_version || "v3.0",
            };
          })
        );
      }

      // 6. Hydrate Career Journey Tasks & Voluntary Events
      if (journeyRes.ok) {
        const jJson = await journeyRes.json();
        const tasksRows = Array.isArray(jJson.tasks) ? jJson.tasks : [];
        setJourneyTasks(
          tasksRows.map((t: Record<string, unknown>) => ({
            id: String(t.id),
            title: String(t.title),
            description: t.description ? String(t.description) : null,
            category: String(t.category || "action_item"),
            sourceType: String(t.source_type || "student"),
            sourceBookingId: t.source_booking_id ? String(t.source_booking_id) : null,
            sourceReportId: t.source_report_id ? String(t.source_report_id) : null,
            serviceCode: t.service_code ? String(t.service_code) : null,
            status: t.status as CareerJourneyTask["status"],
            priority: (t.priority as CareerJourneyTask["priority"]) || "medium",
            microSteps: Array.isArray(t.micro_steps_json) ? (t.micro_steps_json as string[]) : [],
            resources: Array.isArray(t.resources_json)
              ? (t.resources_json as CareerJourneyTask["resources"])
              : [],
            practicePrompts: Array.isArray(t.practice_prompts_json)
              ? (t.practice_prompts_json as string[])
              : [],
            createdAt: String(t.created_at || new Date().toISOString()),
          }))
        );
        const eventRows = Array.isArray(jJson.events) ? jJson.events : [];
        setVoluntaryOutcomes(
          eventRows.map((ev: Record<string, unknown>) => ({
            id: String(ev.id),
            category: (String(ev.category || "Application Sent") as VoluntaryOutcome["category"]),
            title: String(ev.title),
            recordedDate: new Date(String(ev.created_at || Date.now())).toLocaleDateString("en-IN"),
            verificationState:
              ev.metadata && (ev.metadata as Record<string, unknown>).self_reported
                ? "Self-Reported"
                : "System Evidence",
          }))
        );
      }

      // 7. Hydrate Notifications
      if (notifRes.ok) {
        const nJson = await notifRes.json();
        const rows = Array.isArray(nJson.notifications) ? nJson.notifications : [];
        setNotifications(
          rows.map((n: Record<string, unknown>) => ({
            id: String(n.id),
            title: String(n.title),
            description: String(n.body || ""),
            timestamp: new Date(String(n.created_at || Date.now())).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            }),
            unread: !Boolean(n.read),
            targetRoute: n.type === "report" ? "reports" : n.type === "onboarding" ? "settings" : "bookings",
          }))
        );
      }

      // 8. Hydrate Membership
      if (membershipRes.data && typeof membershipRes.data === "object") {
        const m = membershipRes.data as Record<string, unknown>;
        const plan = String(m.plan || "free").toLowerCase();
        const uiTier: MembershipData["tier"] =
          plan === "elite" ? "Elite" : plan === "pro" ? "Pro" : "Free";
        const disc = uiTier === "Elite" ? 15 : uiTier === "Pro" ? 10 : 0;
        setMembership({
          tier: uiTier,
          billingInterval: m.billing_cycle === "yearly" ? "annual" : "monthly",
          status:
            m.status === "cancelled"
              ? "Cancelled (Active Until Period End)"
              : "Active",
          startedDate: m.started_at
            ? new Date(String(m.started_at)).toLocaleDateString("en-IN")
            : "Current",
          renewalDate: m.current_period_end
            ? new Date(String(m.current_period_end)).toLocaleDateString("en-IN")
            : "Flexible",
          discountPercent: disc,
          invoices: [],
        });
      }

      // 9. Hydrate Public Mentors for Global Ctrl+K Search
      if (Array.isArray(directoryRes.data)) {
        setPublicMentors(
          (directoryRes.data as Array<Record<string, unknown>>).map((m) => ({
            id: String(m.id),
            slug: String(m.slug || m.id),
            name: String(m.name || "Verified Mentor"),
            headline: String(m.headline || m.jobTitle || ""),
          }))
        );
      }
    } catch (err) {
      console.warn("Error hydrating student portal:", err);
    }
  }, [supabase, user]);

  React.useEffect(() => {
    reloadStudentPortal();
  }, [reloadStudentPortal]);

  // Compute live Guided Journey Stages strictly from real verified evidence
  const journeyStages = React.useMemo<JourneyStage[]>(() => {
    const hasReadiness = history.length > 0;
    const hasDeliveredReport = reports.length > 0;
    const hasAcceptedTask = journeyTasks.some((t) =>
      ["accepted", "in_progress", "completed"].includes(t.status)
    );
    const hasCompletedTask = journeyTasks.some((t) => t.status === "completed");
    const hasMilestone = voluntaryOutcomes.some((v) => v.verificationState === "Self-Reported");

    return SEED_JOURNEY_STAGES.map((base, idx) => {
      if (idx === 0) {
        const done = profile.onboardingCompleted && hasReadiness;
        return {
          ...base,
          status: done ? "Completed" : "Current Stage",
          requirements: [
            {
              id: "jr-1",
              label: "Complete 10-step Student Profile & Goal configuration",
              met: profile.onboardingCompleted,
              evidenceNote: profile.onboardingCompleted
                ? `Configured (${profile.targetRole || profile.segment})`
                : "Pending onboarding completion",
            },
            {
              id: "jr-2",
              label: "Record optional 8-Dimension Readiness baseline",
              met: hasReadiness,
              evidenceNote: hasReadiness
                ? `Latest score: ${history[0]?.score}/100`
                : "Available anytime on the Career Readiness tab",
            },
          ],
        };
      }
      if (idx === 1) {
        const done = hasDeliveredReport && hasAcceptedTask;
        return {
          ...base,
          status: done ? "Completed" : profile.onboardingCompleted ? "Current Stage" : "Upcoming",
          requirements: [
            {
              id: "jr-3",
              label: "Complete a verified 1:1 mentor session & receive deliverable report",
              met: hasDeliveredReport,
              evidenceNote: hasDeliveredReport
                ? `${reports.length} report(s) delivered`
                : "Awaiting first mentor deliverable report",
            },
            {
              id: "jr-4",
              label: "Review & explicitly accept mentor action items into Career Journey",
              met: hasAcceptedTask,
              evidenceNote: hasAcceptedTask
                ? "Action items active in Career Journey"
                : "Accept proposed tasks after receiving a report",
            },
          ],
        };
      }
      return {
        ...base,
        status: hasCompletedTask && hasMilestone ? "Completed" : hasAcceptedTask ? "Current Stage" : "Upcoming",
        requirements: [
          {
            id: "jr-5",
            label: "Complete accepted action plan tasks",
            met: hasCompletedTask,
            evidenceNote: hasCompletedTask ? "Task completion recorded" : "Pending task completion",
          },
          {
            id: "jr-6",
            label: "Record self-reported interview or application milestone",
            met: hasMilestone,
            evidenceNote: hasMilestone ? "Milestones tracked" : "Log voluntary progress anytime",
          },
        ],
      };
    });
  }, [history, journeyTasks, profile.onboardingCompleted, profile.segment, profile.targetRole, reports.length, voluntaryOutcomes]);

  // Sync tab with URL search parameter
  React.useEffect(() => {
    const t = searchParams.get("tab");
    if (t && t !== activeTab) {
      setActiveTab(t);
    }
  }, [searchParams]);

  // Keyboard shortcut Ctrl+K / Cmd+K for search
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const showToast = (tone: ToastMessage["tone"], title: string, detail?: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, tone, title, detail }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4600);
  };

  const handleNavigate = (tab: string, recordId?: string) => {
    setActiveTab(tab);
    setRecordFocusId(recordId);
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
    setProfileDropdownOpen(false);
    setSearchModalOpen(false);
    if (typeof window !== "undefined") {
      const newUrl = recordId ? `/dashboard?tab=${tab}&id=${recordId}` : `/dashboard?tab=${tab}`;
      window.history.replaceState(null, "", newUrl);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleStartBooking = (serviceId: string, mentorSlug?: string) => {
    setBookingModalState({ open: true, serviceId, mentorSlug });
  };

  const handleToggleBundle = (serviceId: string) => {
    setBundleServiceIds((prev) => {
      if (prev.includes(serviceId)) {
        return prev.filter((id) => id !== serviceId);
      }
      if (prev.length >= 3) {
        showToast(
          "warning",
          "Bundle Limit Reached (3 Services)",
          "Remove one selected service before adding a different service."
        );
        return prev;
      }
      showToast("info", `Added ${serviceId} to Custom 3-Service Bundle`);
      return [...prev, serviceId];
    });
  };

  const handleBookingConfirmed = (payload: BookingConfirmationPayload) => {
    const newId = payload.bookingId || `SBK-${Date.now()}`;
    const newRef = payload.bookingRef || newId;

    void reloadStudentPortal();
    void refreshReferralSummary();
    showToast(
      "success",
      payload.mode === "Direct"
        ? `Booking Confirmed (${newRef})`
        : `Custom Offer Dispatched (${newRef})`,
      payload.mode === "Direct"
        ? `Verified payment of ${formatPaise(payload.finalPaidPaise)}.`
        : `${formatPaise(payload.finalPaidPaise)} is 100% safe in DreamX Escrow. You can claim a full 100% refund at 2h if unmatched.`
    );
    handleNavigate("bookings", newId);
  };

  const handlePurchaseBundle = (
    _serviceIds: string[],
    payablePaise: number,
    appliedDiscountLabel: string
  ) => {
    setBundleServiceIds([]);
    void reloadStudentPortal();
    void refreshReferralSummary();
    showToast(
      "success",
      "Custom 3-Service Bundle Confirmed",
      `All 3 Smart Match entitlements created (${appliedDiscountLabel} · ${formatPaise(payablePaise)} total).`
    );
    handleNavigate("bookings");
  };

  const handleChooseFallbackSlot = async (bookingId: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking?.smartMatchRequestId) {
      showToast("warning", "Smart Match Record Unavailable", "Unable to locate the Smart Match request ID.");
      return;
    }
    try {
      const res = await fetch("/api/smart-match/timeout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: booking.smartMatchRequestId, choice: "choose_open_slot" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast("danger", "Could Not Switch Slot", json.error || "Unable to confirm alternative slot.");
        return;
      }
      await reloadStudentPortal();
      showToast("success", "Alternative Open Slot Selected", "Pick your preferred open slot to lock in your session.");
    } catch {
      showToast("danger", "Network Error", "Could not confirm open slot right now.");
    }
  };

  const handleChooseFallbackRefund = async (bookingId: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking?.smartMatchRequestId) {
      showToast("warning", "Smart Match Record Unavailable", "Unable to locate the Smart Match request ID.");
      return;
    }
    try {
      const res = await fetch("/api/smart-match/timeout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: booking.smartMatchRequestId, choice: "refund" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast("danger", "Refund Request Failed", json.error || "Unable to initiate refund.");
        return;
      }
      await reloadStudentPortal();
      showToast("info", "100% Full Refund Initiated", "Refund status bar updated on your booking card.");
    } catch {
      showToast("danger", "Network Error", "Could not request refund right now.");
    }
  };

  const handleStudentRescheduleBooking = async (
    bookingId: string,
    newSessionStart: string,
    newSessionEnd: string,
    newSlotId?: string | null
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch("/api/bookings/reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          newSessionStart,
          newSessionEnd,
          newSlotId: newSlotId || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        const msg = json.error || "Unable to reschedule booking.";
        showToast("danger", "Reschedule Declined", msg);
        return { ok: false, error: msg };
      }
      await reloadStudentPortal();
      showToast(
        "success",
        "Session Rescheduled",
        "Your booking moved to the new IST slot with ₹0 extra charge."
      );
      return { ok: true };
    } catch {
      const msg = "Network error while rescheduling booking.";
      showToast("danger", "Network Error", msg);
      return { ok: false, error: msg };
    }
  };

  const handleMentorCancelledChoice = async (
    bookingId: string,
    choice: "refund" | "reschedule_credit"
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch("/api/cancellation/choice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, choice }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = json.error || "Unable to record your choice.";
        showToast("danger", "Action Failed", msg);
        return { ok: false, error: msg };
      }
      await reloadStudentPortal();
      showToast(
        choice === "refund" ? "info" : "success",
        choice === "refund" ? "100% Refund Requested" : "Free Reschedule Credit Claimed",
        choice === "refund"
          ? "Razorpay refund initiated; track settlement steps on your booking card."
          : "Pick any open slot with ₹0 extra payment."
      );
      return { ok: true };
    } catch {
      const msg = "Network error while submitting cancellation choice.";
      showToast("danger", "Network Error", msg);
      return { ok: false, error: msg };
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    try {
      const res = await fetch("/api/cancellation/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, reason: "Student cancelled from Bookings dashboard" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast("danger", "Cancellation Failed", json.error || "Unable to cancel booking.");
        return;
      }
      await reloadStudentPortal();
      showToast("info", "Booking Cancelled", "Cancellation and eligible refund rules applied.");
    } catch {
      showToast("danger", "Network Error", "Could not cancel booking right now.");
    }
  };

  const handleSubmitPostSessionIssue = async (bookingId: string, issueText: string) => {
    try {
      const res = await fetch("/api/disputes/raise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          reasonCode: "SESSION_QUALITY_CONCERN",
          complaintText: issueText,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast("danger", "Dispute Submission Failed", json.error || "Unable to submit issue.");
        return;
      }
      await reloadStudentPortal();
      showToast(
        "info",
        "Post-Session Issue Logged",
        "Operations will review attendance and deliverable evidence under policy."
      );
    } catch {
      showToast("danger", "Network Error", "Could not submit issue.");
    }
  };

  const handleJoinSession = async (booking: StudentBooking) => {
    try {
      await fetch("/api/attendance/mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id, status: "joined" }),
      });
    } catch {
      // Do not block opening authorized meeting URL if telemetry ping retries
    }
    if (booking.meetingUrl) {
      window.open(booking.meetingUrl, "_blank", "noopener,noreferrer");
    }
    showToast("success", `Joined Session (${booking.bookingRef})`, "Attendance logged.");
  };

  const handleCompleteHeldCheckout = async (booking: StudentBooking) => {
    try {
      const outcome = await launchRazorpayCheckout({
        description: `Held Session Checkout (${booking.bookingRef})`,
        prefill: {
          name: user?.name,
          email: user?.email,
          contact: user?.phone,
        },
        createOrderBody: {
          purpose: "booking",
          bookingId: booking.id,
        },
        verifyBody: {
          purpose: "booking",
          bookingId: booking.id,
        },
      });
      if (outcome.status === "cancelled") {
        showToast("warning", "Checkout Cancelled", "Payment was dismissed before completion.");
        return;
      }
      if (outcome.status === "failed") {
        showToast("danger", "Payment Failed", outcome.error);
        return;
      }
      await reloadStudentPortal();
      showToast("success", "Payment Confirmed", `Booking ${booking.bookingRef} is confirmed.`);
    } catch {
      showToast("danger", "Checkout Error", "Could not confirm payment.");
    }
  };

  const handleSubmitFeedback = async (
    bookingId: string,
    rating: number,
    feedbackText: string,
    recommendToPeers: boolean,
    extras?: {
      behaviourRating?: number;
      clarityRating?: number;
      disagreementNote?: string;
    }
  ) => {
    const res = await fetch("/api/feedback/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId,
        rating,
        feedbackText,
        recommendToPeers,
        behaviourRating: extras?.behaviourRating ?? rating,
        clarityRating: extras?.clarityRating ?? rating,
        disagreementNote: extras?.disagreementNote ?? null,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast("danger", "Review Failed", json.error || "Could not submit session review.");
      return;
    }
    await reloadStudentPortal();
    showToast("success", "Verified Review Submitted", "Thank you for rating your mentor session.");
  };

  const handleSaveSelfAssessment = async (scores: Record<number, number>) => {
    const res = await fetch("/api/student/readiness", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        segment: mapUiSegmentToDb(profile.segment),
        dimensionScores: Object.fromEntries(
          Object.entries(scores).map(([k, v]) => [String(k), v])
        ),
        portfolioNotApplicable: profile.portfolioNotApplicable,
        triggerNote: "Student Self-Assessment Snapshot",
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast("danger", "Could Not Save Readiness", json.error || "Please rate at least one dimension.");
      return;
    }
    await reloadStudentPortal();
    showToast("success", "Readiness Snapshot Saved", "Your 8-Dimension matrix is updated.");
  };

  const handleAddJourneyTask = async (title: string, priority: "high" | "medium" | "low") => {
    const res = await fetch("/api/student/journey", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "task", title, priority }),
    });
    if (res.ok) {
      await reloadStudentPortal();
      showToast("success", "Task Added", title);
    }
  };

  const handleUpdateTaskStatus = async (
    taskId: string,
    status: "accepted" | "in_progress" | "completed" | "dismissed"
  ) => {
    const res = await fetch("/api/student/journey", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId, status }),
    });
    if (res.ok) {
      await reloadStudentPortal();
      showToast(
        "success",
        status === "accepted"
          ? "Action Item Accepted into Journey"
          : status === "completed"
          ? "Task Completed"
          : status === "dismissed"
          ? "Proposal Dismissed"
          : "Task Marked In Progress"
      );
    }
  };

  const handleTogglePortfolioNA = () => {
    const nextVal = !profile.portfolioNotApplicable;
    const updatedDims = dimensions.map((d) =>
      d.dimension === "Portfolio"
        ? {
            ...d,
            notApplicable: nextVal,
            status: (nextVal
              ? "Not Applicable"
              : d.score !== null && d.score > 0
              ? "Baseline Self-Report"
              : "Not Assessed") as ReadinessDimension["status"],
          }
        : d
    );
    setProfile((prev) => ({ ...prev, portfolioNotApplicable: nextVal }));
    setDimensions(updatedDims);
    const scoreResult = calculateReadinessScore(updatedDims, profile.segment, nextVal);
    if (scoreResult.overallScore !== null) {
      setHistory((prev) => [
        ...prev,
        {
          id: `rh-${Date.now()}`,
          date: "06 Nov 2026",
          score: scoreResult.overallScore!,
          assessedCount: scoreResult.assessedCount,
          applicableCount: scoreResult.applicableCount,
          triggerNote: nextVal
            ? "Marked Portfolio N/A (weight redistributed)"
            : "Marked Portfolio Applicable",
          rubricVersion: "rubric-v3.0",
        },
      ]);
    }
    showToast(
      "info",
      nextVal ? "Portfolio Marked N/A — Weights Redistributed" : "Portfolio Marked Applicable"
    );
  };

  const handleRequestReassessment = (dimension: string, evidenceNote: string) => {
    setDimensions((prev) =>
      prev.map((d) =>
        d.dimension === dimension
          ? {
              ...d,
              lastUpdated: "06 Nov 2026 (Artifact attached)",
              evidenceSummary: `${d.evidenceSummary} · Student note: "${evidenceNote}"`,
            }
          : d
      )
    );
    showToast(
      "success",
      `Evidence Attached for ${dimension}`,
      "Queued as context for your next mentor reassessment."
    );
  };

  const handleChangeMembership = async (tier: "Free" | "Pro" | "Elite", interval: "monthly" | "annual") => {
    const planSlug = tier.toLowerCase();
    const billingCycle = interval === "annual" ? "yearly" : "monthly";

    if (planSlug === "free") {
      const res = await fetch("/api/membership/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: "free", billingCycle }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast("danger", "Membership Change Failed", json.error || "Unable to update membership.");
        return;
      }
      await reloadStudentPortal();
      showToast("success", "Switched to Free Plan", json.message);
      return;
    }

    const outcome = await launchRazorpayCheckout<{ message?: string }>({
      description: `DreamX ${tier} Membership (${interval === "annual" ? "Annual" : "Monthly"})`,
      prefill: {
        name: user?.name,
        email: user?.email,
        contact: user?.phone,
      },
      createOrderBody: {
        purpose: "membership",
        plan: planSlug,
        billingCycle,
      },
      verifyBody: {
        purpose: "membership",
        plan: planSlug,
        billingCycle,
      },
    });
    if (outcome.status === "cancelled") {
      showToast("info", "Checkout Cancelled", "Membership upgrade was cancelled.");
      return;
    }
    if (outcome.status === "failed") {
      showToast("danger", "Membership Payment Failed", outcome.error);
      return;
    }
    await reloadStudentPortal();
    showToast("success", `Switched to ${tier} Plan`, outcome.data?.message || "Membership active.");
  };

  const handleToggleCancelRenewal = async () => {
    const res = await fetch("/api/membership/cancel", { method: "POST" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast("danger", "Update Failed", json.error || "Could not update renewal.");
      return;
    }
    await reloadStudentPortal();
    showToast("info", "Membership Updated", json.message);
  };

  const handlePrivacyRequest = async (type: string) => {
    const res = await fetch("/api/student/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestType: type }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast("danger", "Privacy Request Failed", json.error || "Could not log privacy request.");
      return;
    }
    showToast("info", "Privacy Request Submitted", `Logged DPDP request: "${type}".`);
  };

  // Badge calculations
  const attentionCount = bookings.filter(
    (b) => b.status === "Needs Decision" || b.status === "Ready to Join"
  ).length;
  const unassessedCount = dimensions.filter(
    (d) => !(profile.portfolioNotApplicable && d.dimension === "Portfolio") && d.score === null
  ).length;
  const unreadCount = notifications.filter((n) => n.unread).length;

  const navItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "discover", label: "Discover", icon: Compass },
    {
      id: "services",
      label: "Services",
      icon: BookOpen,
      badgeCount: bundleServiceIds.length > 0 ? bundleServiceIds.length : undefined,
      badgeTone: "primary" as const,
    },
    {
      id: "bookings",
      label: "My Bookings",
      icon: Calendar,
      badgeCount: attentionCount || undefined,
      badgeTone: "warning" as const,
    },
    {
      id: "readiness",
      label: "Career Readiness",
      icon: BarChart3,
      badgeCount: unassessedCount || undefined,
      badgeTone: "primary" as const,
    },
    { id: "journey", label: "Career Journey", icon: Map },
    {
      id: "reports",
      label: "Reports",
      icon: FileCheck,
      badgeCount: reports.length || undefined,
      badgeTone: "success" as const,
    },
    { id: "membership", label: "Membership", icon: CreditCard },
    {
      id: "referrals",
      label: "Refer & Earn",
      icon: Gift,
      badgeCount: referralStrip.unscratchedCount || undefined,
      badgeTone: "success" as const,
    },
    { id: "settings", label: "Profile & Settings", icon: Settings },
    { id: "privacy", label: "Privacy & Data Control", icon: ShieldCheck },
  ];

  // Global search matching
  const searchResults = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: {
      id: string;
      kind: "Service" | "Mentor" | "Booking" | "Report";
      title: string;
      sub: string;
      route: string;
      recordId?: string;
    }[] = [];

    SERVICES_CATALOGUE.forEach((s) => {
      if (
        s.id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.shortOutcome.toLowerCase().includes(q)
      ) {
        results.push({
          id: `st-svc-${s.id}`,
          kind: "Service",
          title: `${s.id} · ${s.name}`,
          sub: `${s.durationMinutes} min · ${formatPaise(s.listPricePaise)}`,
          route: "services",
          recordId: s.id,
        });
      }
    });

    publicMentors.forEach((m) => {
      if (m.name.toLowerCase().includes(q) || m.headline.toLowerCase().includes(q)) {
        results.push({
          id: `st-m-${m.id}`,
          kind: "Mentor",
          title: m.name,
          sub: m.headline,
          route: "services",
          recordId: `mentor:${m.slug}`,
        });
      }
    });

    bookings.forEach((b) => {
      const s = getServiceById(b.serviceId);
      if (
        b.bookingRef.toLowerCase().includes(q) ||
        b.mentorName.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q)
      ) {
        results.push({
          id: `st-bk-${b.id}`,
          kind: "Booking",
          title: `${b.bookingRef} · ${s.name}`,
          sub: `${b.mentorName} · ${b.status}`,
          route: "bookings",
          recordId: b.id,
        });
      }
    });

    reports.forEach((r) => {
      const s = getServiceById(r.serviceId);
      if (
        r.id.toLowerCase().includes(q) ||
        s.deliverableName.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q)
      ) {
        results.push({
          id: `st-rpt-${r.id}`,
          kind: "Report",
          title: `${r.id} · ${s.deliverableName}`,
          sub: `${r.sessionDate} · ${r.bookingRef}`,
          route: "reports",
          recordId: r.id,
        });
      }
    });

    return results.slice(0, 6);
  }, [searchQuery, bookings, reports]);

  return (
    <div className="min-h-screen relative text-zinc-900 flex flex-col font-sans">
      {/* Background Canvas */}
      <FlowingGradientBackground mode={ambientMode} onColorTelemetry={setColorTelemetry} />

      <div className="flex-1 flex flex-col p-2 sm:p-3.5 gap-3 max-w-[1600px] w-full mx-auto pb-20 lg:pb-3.5">
        {/* Top Header Navbar */}
        <header className="sticky top-2 sm:top-3.5 z-30 rounded-2xl border border-white/80 bg-white/84 backdrop-blur-xl px-4 py-2.5 shadow-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-zinc-700 hover:bg-zinc-100"
              aria-label="Open mobile navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* DreamX Brand */}
            <button
              type="button"
              onClick={() => handleNavigate("overview")}
              className="flex items-center gap-2.5 text-left focus:outline-none"
            >
              <div
                className="h-9 w-9 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-xs"
                style={{
                  background: `linear-gradient(135deg, #5145cd 0%, hsl(${colorTelemetry.huePrimary}, 72%, 52%) 100%)`,
                }}
              >
                DX
              </div>
              <div className="hidden sm:block">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-base text-zinc-900 tracking-tight">
                    DreamX
                  </span>
                  <span className="rounded-md bg-indigo-50 border border-indigo-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-[#4035b3]">
                    STUDENT PORTAL
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 font-mono truncate">
                  /dashboard · Verified 1:1 Mentorship
                </p>
              </div>
            </button>
          </div>

          {/* Search Trigger */}
          <div className="relative flex-1 max-w-md hidden md:block">
            <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchModalOpen(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search career services, mentors, bookings... (Ctrl+K)"
              aria-label="Search student portal"
              className="w-full rounded-xl border border-zinc-200/90 bg-white/90 pl-9 pr-14 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5145cd] focus:bg-white focus:outline-none"
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
              ⌘K
            </kbd>
          </div>

          {/* Right Header Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Ambient Mode Switcher */}
            <div className="hidden xl:flex items-center gap-1 rounded-xl border border-zinc-200/90 bg-white/85 p-1">
              <span
                className="h-3 w-3 rounded-full ml-1.5 mr-0.5 shrink-0 transition-colors"
                style={{ backgroundColor: `hsl(${colorTelemetry.huePrimary}, 82%, 58%)` }}
                title={`Mouse-reactive hue: ${colorTelemetry.huePrimary}°`}
              />
              {[
                { id: "vibrant" as const, label: "Flow" },
                { id: "balanced" as const, label: "Soft" },
                { id: "calm" as const, label: "Calm" },
                { id: "showcase" as const, label: "Canvas" },
              ].map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setAmbientMode(mode.id)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                    ambientMode === mode.id
                      ? "bg-[#5145cd] text-white"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {/* Mobile Ambient Mode Cycle */}
            <button
              type="button"
              onClick={() =>
                setAmbientMode((m) =>
                  m === "vibrant" ? "balanced" : m === "balanced" ? "calm" : "vibrant"
                )
              }
              title="Cycle ambient gradient mode"
              aria-label="Cycle ambient gradient mode"
              className="xl:hidden rounded-xl border border-zinc-200 bg-white/90 p-2 text-zinc-700 hover:bg-white"
            >
              <Palette className="h-4 w-4 text-[#5145cd]" />
            </button>

            {/* Trust Guide Button */}
            <button
              type="button"
              onClick={() => setTrustGuideOpen(true)}
              aria-label="Student booking, refund, and readiness policy guide"
              title="Student Trust & Refund Guide"
              className="rounded-xl border border-zinc-200 bg-white/90 p-2 text-zinc-700 hover:bg-white"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setProfileDropdownOpen(false);
                }}
                aria-label={`Student notifications (${unreadCount} unread)`}
                className="relative rounded-xl border border-zinc-200 bg-white/90 p-2 text-zinc-700 hover:bg-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#5145cd] text-[10px] font-bold text-white flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notifications Dropdown */}
              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-zinc-200 bg-white shadow-2xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-900">
                      Notifications ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
                        await fetch("/api/student/notifications", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ markAllRead: true }),
                        }).catch(() => {});
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5145cd] hover:underline"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-xs text-zinc-500 text-center">
                        No notifications yet. Booking confirmations and report alerts appear here.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={async () => {
                            setNotifications((prev) =>
                              prev.map((item) => (item.id === n.id ? { ...item, unread: false } : item))
                            );
                            await fetch("/api/student/notifications", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ notificationId: n.id }),
                            }).catch(() => {});
                            handleNavigate(n.targetRoute, n.targetRecordId);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-zinc-50 flex items-start gap-2.5 transition-colors ${
                            n.unread ? "bg-indigo-50/35" : "bg-white"
                          }`}
                        >
                        <span
                          className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                            n.unread ? "bg-[#5145cd]" : "bg-transparent"
                          }`}
                        />
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-xs font-semibold text-zinc-900">{n.title}</p>
                          <p className="text-[11px] text-zinc-600 leading-snug">{n.description}</p>
                          <p className="text-[10px] font-mono text-zinc-400">{n.timestamp}</p>
                        </div>
                      </button>
                    ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Avatar / Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileDropdownOpen((prev) => !prev);
                  setNotificationsOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white/90 pl-1.5 pr-2.5 py-1 hover:bg-white"
              >
                <span className="h-7 w-7 rounded-lg bg-[#5145cd] text-white text-xs font-bold flex items-center justify-center">
                  {profile.firstName?.[0] || "S"}
                  {profile.lastName?.[0] || ""}
                </span>
                <span className="hidden md:block text-xs font-semibold text-zinc-800 max-w-[110px] truncate">
                  {profile.firstName} {profile.lastName}
                </span>
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-zinc-200 bg-white shadow-2xl z-40 p-3 space-y-2.5">
                  <div className="px-2 py-1 border-b border-zinc-100">
                    <p className="text-xs font-bold text-zinc-900">
                      {profile.firstName} {profile.lastName}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {membership.tier} Plan ({membership.discountPercent}% off) · {profile.segment}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      router.push("/dashboard/onboarding");
                    }}
                    className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                  >
                    Career Onboarding Wizard
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      handleNavigate("settings");
                    }}
                    className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                  >
                    Profile & Privacy Settings
                  </button>
                  <div className="my-1 border-t border-zinc-200/80" />
                  <button
                    type="button"
                    onClick={async () => {
                      setProfileDropdownOpen(false);
                      await logout();
                      router.replace("/login");
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Body with Sidebar + Active View */}
        <div className="flex-1 flex gap-3.5 items-start">
          {/* Desktop Left Sidebar */}
          <aside
            aria-label="Student primary navigation"
            className={`hidden lg:flex flex-col sticky top-[76px] rounded-2xl border border-white/80 bg-white/84 backdrop-blur-xl p-2.5 shadow-xs transition-all ${
              sidebarCollapsed ? "w-[68px]" : "w-60"
            }`}
          >
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    title={sidebarCollapsed ? item.label : undefined}
                    aria-current={isActive ? "page" : undefined}
                    className={`tactile tactile-target w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? "bg-[#6366F1] text-white shadow-xs shadow-[#6366F1]/25"
                        : "text-[#475569] hover:bg-white hover:text-[#0F172A]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${isActive ? "text-white" : "text-zinc-500"}`}
                      />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!sidebarCollapsed && item.badgeCount && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                          isActive
                            ? "bg-white/20 text-white"
                            : item.badgeTone === "warning"
                            ? "bg-amber-100 text-amber-900"
                            : item.badgeTone === "success"
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-indigo-100 text-[#4035b3]"
                        }`}
                      >
                        {item.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Sidebar Footer */}
            <div className="mt-4 pt-3 border-t border-zinc-200/75 space-y-2 px-1">
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  router.replace("/login");
                }}
                aria-label="Sign Out"
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs font-medium text-zinc-700 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                {!sidebarCollapsed && <span>Sign Out</span>}
              </button>
              <div className="flex items-center justify-between">
                {!sidebarCollapsed && (
                  <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                    <Users className="h-3 w-3 text-[#5145cd]" />
                    Student Portal
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed((c) => !c)}
                  aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900 ml-auto"
                >
                  {sidebarCollapsed ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronLeft className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </aside>

          {/* Active View Container */}
          <main className="flex-1 min-w-0">
            <PageTransition transitionKey={activeTab}>
            {activeTab === "overview" && (
              <StudentOverviewView
                profile={profile}
                dimensions={dimensions}
                bookings={bookings}
                reports={reports}
                journeyStages={journeyStages}
                membership={membership}
                referralStrip={referralStrip}
                onNavigate={handleNavigate}
                onStartBooking={(svcId) => handleStartBooking(svcId)}
                onOpenOnboarding={() => setOnboardingOpen(true)}
                onJoinSessionToast={(ref) =>
                  showToast(
                    "success",
                    `Connected to Authorized Session (${ref})`,
                    "Server verified your session-room token."
                  )
                }
              />
            )}

            {activeTab === "discover" && (
              <StudentDiscoverView
                membershipTier={membership.tier}
                dimensions={dimensions}
                bundleServiceIds={bundleServiceIds}
                onStartBooking={(svcId) => handleStartBooking(svcId)}
                onToggleBundleService={handleToggleBundle}
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === "services" && (
              <StudentServicesView
                membershipTier={membership.tier}
                initialFocusId={recordFocusId}
                bundleServiceIds={bundleServiceIds}
                onToggleBundleService={handleToggleBundle}
                onClearBundle={() => setBundleServiceIds([])}
                onPurchaseBundle={handlePurchaseBundle}
                onStartBooking={handleStartBooking}
              />
            )}

            {activeTab === "bookings" && (
              <StudentBookingsView
                bookings={bookings}
                initialSelectedId={recordFocusId}
                onChooseFallbackSlot={handleChooseFallbackSlot}
                onChooseFallbackRefund={handleChooseFallbackRefund}
                onStudentCancelBooking={handleCancelBooking}
                onStudentRescheduleBooking={handleStudentRescheduleBooking}
                onChooseMentorCancelledOption={handleMentorCancelledChoice}
                onSubmitPostSessionIssue={handleSubmitPostSessionIssue}
                onJoinSessionToast={(ref) =>
                  showToast(
                    "success",
                    `Connected to Authorized Session (${ref})`,
                    "Server verified your session-room token."
                  )
                }
                onJoinSession={handleJoinSession}
                onCompleteHeldCheckout={handleCompleteHeldCheckout}
                onSubmitFeedback={handleSubmitFeedback}
                onRefreshBookings={reloadStudentPortal}
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === "readiness" && (
              <StudentReadinessView
                segment={profile.segment}
                portfolioNotApplicable={profile.portfolioNotApplicable}
                dimensions={dimensions}
                history={history}
                onTogglePortfolioNA={handleTogglePortfolioNA}
                onRequestReassessment={handleRequestReassessment}
                onSaveSelfAssessment={handleSaveSelfAssessment}
                onStartBooking={(svcId) => handleStartBooking(svcId)}
              />
            )}

            {activeTab === "journey" && (
              <StudentJourneyView
                stages={journeyStages}
                tasks={journeyTasks}
                outcomes={voluntaryOutcomes}
                onAddTask={handleAddJourneyTask}
                onUpdateTaskStatus={handleUpdateTaskStatus}
                onAddVoluntaryOutcome={async (category, title) => {
                  const res = await fetch("/api/student/journey", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ kind: "milestone", category, title }),
                  });
                  if (res.ok) {
                    await reloadStudentPortal();
                    showToast("success", "Milestone Recorded", `Logged "${title}".`);
                  } else {
                    showToast("danger", "Could Not Record Milestone", "Please try again.");
                  }
                }}
                onStartBooking={(svcId) => handleStartBooking(svcId)}
              />
            )}

            {activeTab === "reports" && (
              <StudentReportsView
                reports={reports}
                bookings={bookings}
                initialReportId={recordFocusId}
                onStartBooking={(svcId) => handleStartBooking(svcId)}
                onOpenJourney={() => handleNavigate("journey")}
              />
            )}

            {activeTab === "membership" && (
              <StudentMembershipView
                membership={membership}
                onChangeMembership={handleChangeMembership}
                onToggleCancelRenewal={handleToggleCancelRenewal}
              />
            )}

            {activeTab === "referrals" && (
              <StudentReferralsView
                onToast={showToast}
                onStartBooking={(svcId) => handleStartBooking(svcId)}
                onWalletUpdated={(walletBalancePaise, unscratchedCount) =>
                  setReferralStrip((prev) => ({
                    ...prev,
                    walletBalancePaise,
                    unscratchedCount,
                  }))
                }
              />
            )}

            {activeTab === "settings" && (
              <StudentSettingsView
                profile={profile}
                onSaveProfile={async (updated) => {
                  setProfile(updated);
                  const res = await fetch("/api/student/profile", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      fullName: `${updated.firstName} ${updated.lastName}`.trim(),
                      phone: updated.phone || "",
                      location: updated.location || "",
                      collegeOrCompany: updated.collegeOrCompany || "",
                      education: updated.education || {},
                      careerStage: mapUiSegmentToDb(updated.segment),
                      careerGoals: updated.careerGoals || [],
                      primaryChallenge: updated.primaryChallenge || "",
                      targetRole: updated.targetRole || "",
                      targetDomain: updated.targetDomain || "",
                      targetCompanyTier: updated.targetCompanyTier || "",
                      targetCtcLakhs: updated.targetCtcLakhs ?? null,
                      skills: updated.skills || [],
                      interests: updated.interests || [],
                      linkedinUrl: updated.linkedinUrl || updated.linkedInUrl || "",
                      portfolioUrl: updated.portfolioUrl || "",
                      portfolioNotApplicable: updated.portfolioNotApplicable,
                      privacySettings: updated.privacySettings || {},
                    }),
                  });
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    showToast("danger", "Save Failed", json.error || "Could not update profile.");
                    return false;
                  }
                  await reloadStudentPortal();
                  showToast("success", "Profile Saved", "All fields synced to database.");
                  return true;
                }}
                onResumeUpdated={(resumeUrl, resumeFileName) =>
                  setProfile((prev) => ({
                    ...prev,
                    resumeUrl,
                    resumeFileName,
                    resumeUploadedAt: resumeUrl ? "Stored securely" : null,
                  }))
                }
                onOpenOnboarding={() => router.push("/dashboard/onboarding")}
                onOpenPrivacyCentre={() => handleNavigate("privacy")}
                onPrivacyRequest={handlePrivacyRequest}
              />
            )}

            {activeTab === "privacy" && (
              <StudentPrivacyView
                onToast={(t) => showToast(t.tone, t.title, t.detail)}
              />
            )}
            </PageTransition>
          </main>
        </div>
      </div>

      {/* Global Search Modal */}
      {searchModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-6 pt-16 sm:pt-24 bg-zinc-950/45 backdrop-blur-xs"
          onClick={() => setSearchModalOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-white border border-zinc-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-200">
              <Search className="h-4 w-4 text-zinc-400" />
              <input
                autoFocus
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search services, mentors, bookings, reports..."
                className="flex-1 text-sm bg-transparent border-none outline-none text-zinc-900 placeholder:text-zinc-400"
              />
              <button
                type="button"
                onClick={() => setSearchModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 divide-y divide-zinc-100">
              {searchResults.length === 0 ? (
                <p className="text-xs text-zinc-500 py-6 text-center">
                  {searchQuery.trim()
                    ? `No matches for "${searchQuery}".`
                    : "Type to search career catalogue, verified mentors, or bookings..."}
                </p>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => {
                      setSearchModalOpen(false);
                      handleNavigate(res.route, res.recordId);
                    }}
                    className="w-full text-left rounded-lg p-2.5 hover:bg-indigo-50/70 flex items-center justify-between gap-2 transition-colors"
                  >
                    <div>
                      <p className="text-xs font-semibold text-zinc-900">{res.title}</p>
                      <p className="text-[11px] text-zinc-500">{res.sub}</p>
                    </div>
                    <span className="shrink-0 rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
                      {res.kind}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Booking Modal */}
      <StudentBookingModal
        open={bookingModalState.open}
        serviceId={bookingModalState.serviceId}
        preselectedMentorSlug={bookingModalState.mentorSlug}
        membershipTier={membership.tier}
        onClose={() => setBookingModalState({ open: false, serviceId: null })}
        onBookingConfirmed={handleBookingConfirmed}
      />

      {/* Onboarding Wizard Modal */}
      <StudentOnboardingModal
        open={onboardingOpen}
        profile={profile}
        dimensions={dimensions}
        onClose={() => setOnboardingOpen(false)}
        onCompleteOnboarding={(updatedProfile, updatedDimensions) => {
          setProfile(updatedProfile);
          setDimensions(updatedDimensions);
          showToast("success", "Career Profile Calibrated", "Dashboard readiness updated.");
        }}
      />

      {/* Trust & Policy Guide Modal */}
      <StudentModal
        open={trustGuideOpen}
        onClose={() => setTrustGuideOpen(false)}
        title="DreamX Student Trust & Refund Architecture"
        subtitle="Operational standards, consumer rights, and cancellation rules (PRD 12.1 & 18.3)."
        footer={
          <button
            type="button"
            onClick={() => setTrustGuideOpen(false)}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white"
          >
            I Understand
          </button>
        }
      >
        <div className="space-y-4 text-xs sm:text-sm text-zinc-700">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-1">
            <h4 className="font-bold text-emerald-950 text-xs flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              1. 100% Full Refund Cancellation SLA (PRD 12.1)
            </h4>
            <p className="text-xs text-emerald-900 leading-relaxed">
              You can cancel any scheduled 1:1 session at least 1 hour before start time for an
              immediate 100% full refund back to your original payment method.
            </p>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 space-y-1">
            <h4 className="font-bold text-indigo-950 text-xs flex items-center gap-1.5">
              <BarChart3 className="h-4 w-4 text-[#5145cd]" />
              2. Attributed Readiness Scores (PRD 8.1)
            </h4>
            <p className="text-xs text-indigo-950 leading-relaxed">
              Readiness scores are deterministic preparation benchmarks calculated from documented
              mentor rubric assessments. They are private by default and never promised as a hiring
              or placement guarantee.
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-1">
            <h4 className="font-bold text-amber-950 text-xs flex items-center gap-1.5">
              <HelpCircle className="h-4 w-4 text-amber-700" />
              3. Post-Session Quality Guarantee (48h Window)
            </h4>
            <p className="text-xs text-amber-950 leading-relaxed">
              If a session falls short of the published deliverable scope or suffers technical
              disruption, submit an issue within 48 hours for an Operations review. Substantiated
              claims receive an 80% refund.
            </p>
          </div>
        </div>
      </StudentModal>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="fixed inset-0 bg-zinc-950/45 backdrop-blur-xs" />
          <div
            className="relative w-72 max-w-[80vw] bg-white h-full p-4 flex flex-col justify-between shadow-2xl z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-[#5145cd] text-white font-bold flex items-center justify-center text-xs">
                    DX
                  </div>
                  <div>
                    <p className="font-bold text-sm text-zinc-900">DreamX</p>
                    <p className="text-[10px] text-zinc-500 font-mono">STUDENT PORTAL</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`tactile tactile-target w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                        isActive
                          ? "bg-[#6366F1] text-white"
                          : "text-[#475569] hover:bg-[#F9F9FB]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </span>
                      {item.badgeCount && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isActive ? "bg-white/20 text-white" : "bg-indigo-100 text-[#4035b3]"
                          }`}
                        >
                          {item.badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom-Right Toast Stack */}
      {toasts.length > 0 && (
        <div
          role="region"
          aria-label="Notification toasts"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto rounded-xl p-3.5 shadow-xl border text-xs flex items-start justify-between gap-3 backdrop-blur-md transition-all ${
                toast.tone === "success"
                  ? "bg-emerald-950/90 text-white border-emerald-700/60"
                  : toast.tone === "warning"
                  ? "bg-amber-950/90 text-white border-amber-700/60"
                  : toast.tone === "danger"
                  ? "bg-rose-950/90 text-white border-rose-700/60"
                  : "bg-zinc-950/90 text-white border-zinc-700/60"
              }`}
            >
              <div className="space-y-0.5">
                <p className="font-semibold">{toast.title}</p>
                {toast.detail && <p className="text-[11px] text-white/80">{toast.detail}</p>}
              </div>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="text-white/60 hover:text-white"
                aria-label="Dismiss toast"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
