"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { createClient } from "@/lib/supabase/client";
import { MentorModal } from "@/components/mentor/MentorModal";
import { StatusBadge } from "@/components/mentor/StatusBadge";
import { parseSmartMatchWindows } from "@/lib/mentors/smart-match-windows";
import { AnimatePresence, motion } from "framer-motion";
import { PageTransition, ShimmerCardSkeleton } from "@/components/ui/motion";
import {
  AccountStandingActionItem,
  DEFAULT_MENTOR_PROFILE,
  DEFAULT_TRUST_PILLARS,
  DateException,
  DispatchOffer,
  FinancialLedgerRecord,
  MentorBooking,
  MentorFairnessSnapshot,
  MentorProfileData,
  NotificationItem,
  ServiceApproval,
  ServiceAssessmentSummary,
  SessionReport,
  SupportTicketItem,
  Tone,
  TrustPillar,
  VerificationDocumentItem,
  VerificationEventItem,
  WeeklySlot,
  formatINR,
  getServiceById,
} from "@/components/mentor/types";
import { OverviewView } from "@/components/mentor/views/OverviewView";
import { VerificationView } from "@/components/mentor/views/VerificationView";
import {
  CustomServiceSummary,
  ServicesView,
} from "@/components/mentor/views/ServicesView";
import { AvailabilityView } from "@/components/mentor/views/AvailabilityView";
import { DispatchView } from "@/components/mentor/views/DispatchView";
import { BookingsView } from "@/components/mentor/views/BookingsView";
import {
  ReportSavePayload,
  SessionConsoleView,
} from "@/components/mentor/views/SessionConsoleView";
import { ReportsView } from "@/components/mentor/views/ReportsView";
import { FixVerificationQueuePanel } from "@/components/mentor/FixVerificationQueuePanel";
import { AsyncRoastQueuePanel } from "@/components/mentor/AsyncRoastQueuePanel";
import { EarningsView, type ReferralCommissionRow } from "@/components/mentor/views/EarningsView";
import { ReferralsBadgesView } from "@/components/mentor/views/ReferralsBadgesView";
import { PerformanceView } from "@/components/mentor/views/PerformanceView";
import { AdvancementView } from "@/components/mentor/views/AdvancementView";
import { SupportView } from "@/components/mentor/views/SupportView";
import { SettingsView } from "@/components/mentor/views/SettingsView";
import {
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileCheck2,
  Gift,
  Grid,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Video,
  Wallet,
  X,
  Zap,
} from "lucide-react";

type MentorTab =
  | "overview"
  | "verification"
  | "services"
  | "availability"
  | "dispatch"
  | "bookings"
  | "sessions"
  | "reports"
  | "earnings"
  | "referrals"
  | "performance"
  | "advancement"
  | "support"
  | "settings";

const VALID_TABS: readonly MentorTab[] = [
  "overview",
  "verification",
  "services",
  "availability",
  "dispatch",
  "bookings",
  "sessions",
  "reports",
  "earnings",
  "referrals",
  "performance",
  "advancement",
  "support",
  "settings",
];

const JS_DAY_TO_NAME = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const DAY_NAME_TO_INT: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

function slugifyName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "mentor"
  );
}

function mapApprovalStatus(status: string): ServiceApproval["status"] {
  switch (status) {
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    case "more_info_requested":
      return "More information required";
    case "under_review":
      return "Under review";
    default:
      return "Submitted";
  }
}

function mapBookingStatus(
  status: string,
  sessionStartIso: string
): MentorBooking["status"] {
  if (status === "completed") return "Completed";
  if (status.startsWith("cancelled") || status === "no_show") return "Cancelled";
  const msUntilStart = new Date(sessionStartIso).getTime() - Date.now();
  if (
    status === "in_progress" ||
    (status === "confirmed" && msUntilStart <= 15 * 60 * 1000)
  ) {
    return "Ready to Join";
  }
  return "Confirmed";
}

function mapSettlementLabel(status: string): string {
  switch (status) {
    case "settled":
    case "processing":
      return "Paid Out";
    case "eligible_for_payout":
    case "accrued":
      return "Eligible for Payout";
    case "forfeited":
      return "Forfeited";
    case "on_hold":
      return "On Hold";
    default:
      return "In Escrow";
  }
}

function formatDateYMD(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    });
  } catch {
    return iso.slice(0, 10);
  }
}

function formatTimeHM(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Kolkata",
    });
  } catch {
    return "TBD";
  }
}

function computeSlaRemainingLabel(
  slaDeadlineIso: string,
  isSubmitted: boolean,
  isLate: boolean
): string {
  if (isSubmitted) {
    return isLate ? "Delivered Late" : "Submitted On Time";
  }
  const diffHours = Math.round(
    (new Date(slaDeadlineIso).getTime() - Date.now()) / (1000 * 60 * 60)
  );
  if (diffHours < 0) return `Overdue by ${Math.abs(diffHours)}h`;
  return `${diffHours}h remaining`;
}

function MentorConsoleContent() {
  const searchParams = useSearchParams();
  const { user, logout } = useAuth();
  const supabase = React.useMemo(() => createClient(), []);

  const initialTabParam = searchParams.get("tab") as MentorTab | null;
  const [activeTab, setActiveTab] = React.useState<MentorTab>(
    initialTabParam && VALID_TABS.includes(initialTabParam)
      ? initialTabParam
      : "overview"
  );
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showNotifications, setShowNotifications] = React.useState(false);
  const [isLoadingWorkspace, setIsLoadingWorkspace] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [selectedBookingId, setSelectedBookingId] = React.useState<
    string | undefined
  >(undefined);
  const [selectedReportId, setSelectedReportId] = React.useState<
    string | undefined
  >(undefined);
  const [highlightedOfferId, setHighlightedOfferId] = React.useState<
    string | undefined
  >(undefined);

  // Toast State
  const [toast, setToast] = React.useState<{
    message: string;
    tone: Tone;
  } | null>(null);
  const showToast = React.useCallback(
    (message: string, tone: Tone = "info") => {
      setToast({ message, tone });
    },
    []
  );

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // Live DB Workspace State
  const [profile, setProfile] = React.useState<MentorProfileData>(
    DEFAULT_MENTOR_PROFILE
  );
  const [rawMentorProfile, setRawMentorProfile] = React.useState<
    Record<string, unknown> | undefined
  >(undefined);
  const [accountStatus, setAccountStatus] = React.useState<string>("active");
  const [statusReason, setStatusReason] = React.useState<string | null>(null);
  const [isApplicantMode, setIsApplicantMode] = React.useState(true);
  const [pedigreeApproved, setPedigreeApproved] = React.useState(false);
  const [isAcceptingDirectBookings, setIsAcceptingDirectBookings] =
    React.useState(true);
  const [isAcceptingSmartMatch, setIsAcceptingSmartMatch] =
    React.useState(true);
  const [completedSessionsCount, setCompletedSessionsCount] = React.useState(0);
  const [cancellationCount, setCancellationCount] = React.useState(0);
  const [noShowCount, setNoShowCount] = React.useState(0);
  const [responseSlaMinutes, setResponseSlaMinutes] = React.useState(15);
  const [reviewCount, setReviewCount] = React.useState(0);
  const [averageRating, setAverageRating] = React.useState(0);
  const [fairnessSnapshot, setFairnessSnapshot] =
    React.useState<MentorFairnessSnapshot | null>(null);

  const [trustPillars, setTrustPillars] = React.useState<TrustPillar[]>(
    DEFAULT_TRUST_PILLARS
  );
  const [serviceApprovals, setServiceApprovals] = React.useState<
    ServiceApproval[]
  >([]);
  const [serviceAssessments, setServiceAssessments] = React.useState<
    ServiceAssessmentSummary[]
  >([]);
  const [customServices, setCustomServices] = React.useState<
    CustomServiceSummary[]
  >([]);
  const [customPricingByCode, setCustomPricingByCode] = React.useState<
    Record<string, number>
  >({});
  const [verificationDocuments, setVerificationDocuments] = React.useState<
    VerificationDocumentItem[]
  >([]);
  const [verificationEvents, setVerificationEvents] = React.useState<
    VerificationEventItem[]
  >([]);
  const [standingActions, setStandingActions] = React.useState<
    AccountStandingActionItem[]
  >([]);
  const [weeklySlots, setWeeklySlots] = React.useState<WeeklySlot[]>([]);
  const [exceptions, setExceptions] = React.useState<DateException[]>([]);
  const [dispatchOffers, setDispatchOffers] = React.useState<DispatchOffer[]>(
    []
  );
  const [dispatchMetaById, setDispatchMetaById] = React.useState<
    Record<
      string,
      {
        dispatchId: string;
        requestId: string;
        serviceId: string;
        windows: Array<{ id: string; label: string; startIso: string; endIso?: string; isSameDay?: boolean }>;
      }
    >
  >({});
  const [bookings, setBookings] = React.useState<MentorBooking[]>([]);
  const [reports, setReports] = React.useState<SessionReport[]>([]);
  const [ledger, setLedger] = React.useState<FinancialLedgerRecord[]>([]);
  const [mentorReferralCommissions, setMentorReferralCommissions] = React.useState<
    ReferralCommissionRow[]
  >([]);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(
    []
  );
  const [supportTickets, setSupportTickets] = React.useState<
    SupportTicketItem[]
  >([]);
  const [helpModalOpen, setHelpModalOpen] = React.useState(false);

  const loadWorkspaceData = React.useCallback(
    async (silent = false) => {
      if (!user?.id) return;
      if (!silent) setIsLoadingWorkspace(true);
      else setIsRefreshing(true);

      try {
        const uid = user.id;
        const [
          profileRes,
          mentorProfileRes,
          applicationRes,
          approvalsRes,
          assessmentsRes,
          appealsRes,
          customPricingRes,
          customServicesRes,
          docsRes,
          eventsRes,
          actionsRes,
          slotsRes,
          exceptionsRes,
          dispatchesRes,
          bookingsRes,
          reportsRes,
          settlementsRes,
          notifsRes,
          ticketsRes,
        ] = await Promise.all([
          supabase
            .from("profiles")
            .select(
              "id, full_name, email, role, account_status, status_reason, onboarding_completed"
            )
            .eq("id", uid)
            .maybeSingle(),
          supabase.from("mentor_profiles").select("*").eq("id", uid).maybeSingle(),
          supabase
            .from("mentor_applications")
            .select("*")
            .eq("user_id", uid)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from("mentor_service_approvals")
            .select("*")
            .eq("mentor_id", uid),
          supabase
            .from("mentor_service_assessments")
            .select("*")
            .eq("mentor_id", uid)
            .order("created_at", { ascending: false }),
          supabase
            .from("assessment_appeals")
            .select("assessment_id, status")
            .eq("mentor_id", uid),
          supabase
            .from("mentor_custom_pricing")
            .select("service_code, custom_price_paise")
            .eq("mentor_id", uid)
            .eq("is_active", true),
          supabase
            .from("mentor_custom_services")
            .select("*")
            .eq("mentor_id", uid)
            .order("created_at", { ascending: false }),
          supabase
            .from("mentor_verification_documents")
            .select("*")
            .eq("mentor_id", uid)
            .order("uploaded_at", { ascending: false }),
          supabase
            .from("mentor_verification_events")
            .select("*")
            .eq("mentor_id", uid)
            .eq("is_internal", false)
            .order("created_at", { ascending: false }),
          supabase
            .from("mentor_account_actions")
            .select("*")
            .eq("mentor_id", uid)
            .order("created_at", { ascending: false }),
          supabase
            .from("mentor_availability_slots")
            .select("*")
            .eq("mentor_id", uid)
            .order("day_of_week", { ascending: true }),
          supabase
            .from("mentor_availability_exceptions")
            .select("*")
            .eq("mentor_id", uid)
            .order("exception_date", { ascending: true }),
          supabase
            .from("smart_match_dispatches")
            .select("*")
            .eq("mentor_id", uid)
            .order("created_at", { ascending: false }),
          supabase
            .from("bookings")
            .select("*")
            .eq("mentor_id", uid)
            .order("session_start", { ascending: false }),
          supabase
            .from("session_reports")
            .select("*")
            .eq("mentor_id", uid)
            .order("updated_at", { ascending: false }),
          supabase
            .from("mentor_settlements")
            .select("*")
            .eq("mentor_id", uid)
            .order("created_at", { ascending: false }),
          supabase
            .from("notifications")
            .select("*")
            .eq("user_id", uid)
            .order("created_at", { ascending: false })
            .limit(25),
          supabase
            .from("support_tickets")
            .select("*")
            .eq("user_id", uid)
            .order("created_at", { ascending: false }),
        ]);

        const profRow = profileRes.data;
        const mp = mentorProfileRes.data;
        const app = applicationRes.data;
        const { data: fairnessRpcData, error: fairnessRpcErr } = await supabase.rpc(
          "compute_mentor_fairness_snapshot" as never,
          { p_mentor_id: uid } as never
        );
        if (!fairnessRpcErr && fairnessRpcData) {
          setFairnessSnapshot(fairnessRpcData as unknown as MentorFairnessSnapshot);
        }

        const bookingIdsForBrief = (bookingsRes.data || []).map((bk) => bk.id);
        const prepBriefByBookingId = new Map<string, Record<string, unknown>>();
        if (bookingIdsForBrief.length > 0) {
          const { data: briefRows } = await supabase
            .from("booking_prep_briefs" as never)
            .select("*")
            .in("booking_id", bookingIdsForBrief);
          for (const br of (briefRows || []) as Array<Record<string, unknown>>) {
            if (br.booking_id) prepBriefByBookingId.set(String(br.booking_id), br);
          }
        }

        const standing =
          mp?.account_status || profRow?.account_status || "active";
        setAccountStatus(standing);
        setStatusReason(profRow?.status_reason || null);

        const verifApproved = mp?.verification_status === "approved";
        setPedigreeApproved(verifApproved);
        setIsApplicantMode(!verifApproved);

        setIsAcceptingDirectBookings(mp?.is_accepting_direct_bookings ?? true);
        setIsAcceptingSmartMatch(mp?.is_accepting_smart_match ?? true);
        setCompletedSessionsCount(mp?.completed_sessions_count ?? 0);
        setCancellationCount(mp?.cancellation_count ?? 0);
        setNoShowCount(mp?.no_show_count ?? 0);
        setResponseSlaMinutes(mp?.response_sla_minutes ?? 15);
        setReviewCount(mp?.reviews_count ?? 0);
        setAverageRating(Number(mp?.rating ?? 0));

        const displayName =
          profRow?.full_name || app?.full_name || user.name || "Mentor";
        const employer = mp?.verified_company || mp?.current_employer || app?.current_employer || "";
        const jobTitle = mp?.job_title || app?.job_title || "Engineering Mentor";

        const resolvedSlug = mp?.slug || slugifyName(displayName);
        setRawMentorProfile(
          mp
            ? {
                ...(mp as Record<string, unknown>),
                full_name: displayName,
                displayName,
                slug: resolvedSlug,
                company: employer,
                verifiedCompany: mp.verified_company || "",
                role: jobTitle,
                currentRoleLabel: `${jobTitle}${employer ? ` @ ${employer}` : ""}`,
                workEmail: mp.work_email || "",
              }
            : undefined
        );

        setProfile({
          displayName,
          slug: resolvedSlug,
          headline:
            mp?.headline ||
            app?.headline ||
            (employer ? `${jobTitle} @ ${employer}` : jobTitle),
          bio: mp?.bio || app?.bio || "",
          currentRoleLabel: employer ? `${jobTitle} @ ${employer}` : jobTitle,
          experienceVerificationLabel: mp?.work_email_verified
            ? `Verified Work Email (${mp.work_email})`
            : app?.employment_type === "alumni"
            ? `Alumni Track Documentary Review (${employer || "Pending"})`
            : "Pending Corporate Verification",
          yearsOfExperience: mp?.years_of_experience ?? app?.years_of_experience ?? 0,
          domains: mp?.domains || app?.domains || [],
          skills: Array.isArray(mp?.skills) ? mp.skills : [],
          languages:
            Array.isArray(mp?.languages) && mp.languages.length > 0
              ? mp.languages
              : ["English"],
          educationSummary: "Verified Engineering Background",
          timezone: "Asia/Kolkata (IST)",
          employmentType:
            (mp?.employment_type as "employed" | "alumni") || "employed",
          pastEmployer: employer,
          pastJobTitle: jobTitle,
          workEmail: mp?.work_email || "",
          verifiedCompany: mp?.verified_company || "",
          notifications: {
            inAppDispatch: true,
            emailDigest: true,
            whatsappAlerts: false,
          },
        });

        // Build Trust Pillars from live DB records
        const docs = docsRes.data || [];
        const hasGovId = docs.some((d) => d.document_category === "government_id");
        const hasWorkDoc = docs.some((d) => d.document_category === "work_proof");
        const payoutConfigured = Boolean(mp?.upi_id || mp?.bank_account_number);
        const pillarStatusLabel =
          mp?.verification_status === "approved"
            ? "Approved"
            : mp?.verification_status === "rejected"
            ? "Rejected"
            : app?.more_info_requested_message
            ? "More information required"
            : "Under review";

        setTrustPillars([
          {
            id: "identity",
            title: "1. Identity Verification",
            status: hasGovId || verifApproved ? pillarStatusLabel : "Pending",
            requiredEvidence: [
              "Government photo identity record",
              "Masked ID hash stored in private vault",
            ],
            submittedEvidence: docs
              .filter((d) => d.document_category === "government_id")
              .map((d) => d.original_file_name),
            submittedAt: app?.submitted_at || app?.created_at || "",
            reviewerFeedback: app?.reviewer_notes || undefined,
          },
          {
            id: "employment",
            title: "2. Current / Past Tech Employment",
            status:
              mp?.work_email_verified || verifApproved
                ? "Approved"
                : hasWorkDoc
                ? pillarStatusLabel
                : "Pending",
            requiredEvidence: [
              "Corporate email OTP or alumni documentary proof",
              "Confirmed employer domain",
            ],
            submittedEvidence: [
              ...(mp?.work_email_verified && mp?.work_email
                ? [`OTP Verified: ${mp.work_email}`]
                : []),
              ...docs
                .filter((d) => d.document_category === "work_proof")
                .map((d) => d.original_file_name),
            ],
            submittedAt: app?.submitted_at || app?.created_at || "",
            reviewerFeedback: app?.more_info_requested_message || undefined,
          },
          {
            id: "rubric",
            title: "3. Rubric & 48h SLA Agreement",
            status: app ? "Approved" : "Pending",
            requiredEvidence: [
              "48-hour report delivery commitment",
              "Adherence to objective DreamX rubrics",
            ],
            submittedEvidence: app
              ? ["Signed during Mentor Onboarding"]
              : [],
            submittedAt: app?.submitted_at || app?.created_at || "",
          },
          {
            id: "escrow",
            title: "4. Escrow & Payout Setup (80% Share)",
            status: payoutConfigured ? "Approved" : "Pending",
            requiredEvidence: [
              "UPI VPA or Bank Account / IFSC",
              "TDS & 80/20 payout acknowledgment",
            ],
            submittedEvidence: mp?.upi_id
              ? [`UPI: ${mp.upi_id}`]
              : mp?.bank_account_number
              ? [`Bank IFSC: ${mp.bank_ifsc || "Configured"}`]
              : [],
            submittedAt: mp?.created_at || "",
          },
        ]);

        // Service Approvals
        const approvals = approvalsRes.data || [];
        setServiceApprovals(
          approvals.map((a) => ({
            serviceId: a.service_code,
            status: mapApprovalStatus(a.status),
            activeForBookings: a.active_for_bookings,
            directBookingEnabled: a.direct_booking_enabled,
            smartMatchEnabled: a.smart_match_enabled,
            submittedAt: a.created_at,
            reviewedAt: a.reviewed_at || undefined,
            reviewerNote: a.reviewer_notes || a.rejection_reason || undefined,
          }))
        );

        // Latest AI assessment per service + appeal status
        const appealByAssessment = new Map<string, string>();
        for (const ap of appealsRes.data || []) {
          if (!appealByAssessment.has(ap.assessment_id)) {
            appealByAssessment.set(ap.assessment_id, ap.status);
          }
        }
        const seenServiceAssess = new Set<string>();
        const latestAssessments: ServiceAssessmentSummary[] = [];
        for (const row of assessmentsRes.data || []) {
          if (seenServiceAssess.has(row.service_code)) continue;
          seenServiceAssess.add(row.service_code);
          const fb = row.evaluator_feedback as Record<string, unknown> | null;
          latestAssessments.push({
            id: row.id,
            serviceCode: row.service_code,
            status: row.status as ServiceAssessmentSummary["status"],
            weightedScore:
              row.total_score !== null ? Number(row.total_score) : null,
            challengerScore:
              row.challenger_score !== null
                ? Number(row.challenger_score)
                : null,
            coachingScore:
              row.coaching_score !== null ? Number(row.coaching_score) : null,
            alignmentScore:
              row.alignment_score !== null ? Number(row.alignment_score) : null,
            attemptNumber: row.attempt_number,
            nextEligibleRetakeAt: row.next_eligible_retake_at,
            completedAt: row.completed_at,
            summaryFeedback:
              typeof fb?.summaryFeedback === "string"
                ? fb.summaryFeedback
                : null,
            appealStatus: appealByAssessment.get(row.id) || null,
          });
        }
        setServiceAssessments(latestAssessments);

        // Level-2 Custom Pricing & Services
        const customPriceMap: Record<string, number> = {};
        for (const cp of customPricingRes.data || []) {
          customPriceMap[cp.service_code] = cp.custom_price_paise;
        }
        setCustomPricingByCode(customPriceMap);

        setCustomServices(
          (customServicesRes.data || []).map((cs) => ({
            id: cs.id,
            title: cs.title,
            description: cs.deliverable_spec,
            deliveryMode: cs.category,
            durationMinutes: cs.duration_minutes,
            approvedPricePaise: cs.price_paise,
            deliverableSummary: cs.deliverable_spec,
            isActive: cs.is_active,
          }))
        );

        // Documents & Audit Trail
        setVerificationDocuments(
          docs.map((d) => ({
            id: d.id,
            documentCategory: d.document_category,
            documentType: d.document_type,
            originalFileName: d.original_file_name,
            mimeType: d.mime_type,
            fileSizeBytes: d.file_size_bytes,
            sha256Hash: d.sha256_hash,
            maskedIdentifier: d.masked_identifier,
            status: d.status,
            reviewerNotes: d.reviewer_notes,
            reviewedAt: d.reviewed_at,
            uploadedAt: d.uploaded_at,
          }))
        );

        setVerificationEvents(
          (eventsRes.data || []).map((ev) => ({
            id: ev.id,
            actorRole: ev.actor_role,
            eventType: ev.event_type,
            previousStatus: ev.previous_status,
            newStatus: ev.new_status,
            notes: ev.notes,
            createdAt: ev.created_at,
          }))
        );

        setStandingActions(
          (actionsRes.data || []).map((ac) => ({
            id: ac.id,
            actionType: ac.action_type,
            previousStatus: ac.previous_status,
            newStatus: ac.new_status,
            reason: ac.reason,
            appealText: ac.appeal_text,
            createdAt: ac.created_at,
          }))
        );

        // Availability
        setWeeklySlots(
          (slotsRes.data || []).map((s) => ({
            id: s.id,
            dayOfWeek: JS_DAY_TO_NAME[s.day_of_week] || "Monday",
            startTime: String(s.start_time).slice(0, 5),
            endTime: String(s.end_time).slice(0, 5),
            enabled: s.is_active,
          }))
        );

        setExceptions(
          (exceptionsRes.data || []).map((ex) => ({
            id: ex.id,
            date: ex.exception_date,
            type:
              ex.exception_type === "override" ? "Custom Hours" : "Unavailable",
            customHours:
              ex.start_time && ex.end_time
                ? `${String(ex.start_time).slice(0, 5)}–${String(
                    ex.end_time
                  ).slice(0, 5)}`
                : undefined,
            reason: ex.reason || "",
          }))
        );

        // Bookings + Attendance + Student Names (using non-PII counterpart RPC)
        const bookingRows = bookingsRes.data || [];
        const bookingIds = bookingRows.map((b) => b.id);

        const [counterpartsRes, attendanceRes, refundsRes] = await Promise.all([
          bookingIds.length > 0
            ? supabase.rpc("get_booking_counterpart_profiles", {
                p_booking_ids: bookingIds,
              })
            : Promise.resolve({
                data: [] as Array<{
                  booking_id: string;
                  counterpart_id: string;
                  full_name: string | null;
                }>,
              }),
          bookingIds.length > 0
            ? supabase
                .from("session_attendance")
                .select("booking_id, role, joined_at")
                .in("booking_id", bookingIds)
            : Promise.resolve({
                data: [] as Array<{
                  booking_id: string;
                  role: string;
                  joined_at: string;
                }>,
              }),
          bookingIds.length > 0
            ? supabase
                .from("refunds")
                .select("*")
                .in("booking_id", bookingIds)
                .order("created_at", { ascending: false })
            : Promise.resolve({
                data: [] as Array<{
                  id: string;
                  booking_id: string | null;
                  amount_paise: number;
                  status: "initiated" | "processing" | "completed" | "failed";
                  provider_refund_id: string | null;
                  refund_arn: string | null;
                  reason: string;
                }>,
              }),
        ]);

        const studentNameMap = new Map<string, string>();
        const counterpartByBookingId = new Map<
          string,
          {
            booking_id: string;
            counterpart_id: string;
            full_name: string | null;
            linkedin_url?: string | null;
            github_url?: string | null;
            portfolio_url?: string | null;
            has_resume?: boolean | null;
            target_role?: string | null;
            target_domain?: string | null;
            career_stage?: string | null;
          }
        >();
        for (const rawCp of counterpartsRes.data || []) {
          const cp = rawCp as unknown as {
            booking_id: string;
            counterpart_id: string;
            full_name: string | null;
            linkedin_url?: string | null;
            github_url?: string | null;
            portfolio_url?: string | null;
            has_resume?: boolean | null;
            target_role?: string | null;
            target_domain?: string | null;
            career_stage?: string | null;
          };
          if (cp.booking_id) {
            counterpartByBookingId.set(cp.booking_id, cp);
          }
          if (cp.counterpart_id) {
            studentNameMap.set(cp.counterpart_id, cp.full_name || "DreamX Candidate");
          }
        }

        const reportByBookingId = new Map<
          string,
          NonNullable<typeof reportsRes.data>[number]
        >();
        for (const rep of reportsRes.data || []) {
          if (!reportByBookingId.has(rep.booking_id) && rep.report_status !== "draft") {
            reportByBookingId.set(rep.booking_id, rep);
          } else if (!reportByBookingId.has(rep.booking_id)) {
            reportByBookingId.set(rep.booking_id, rep);
          }
        }

        const bookingById = new Map<string, (typeof bookingRows)[number]>();
        for (const b of bookingRows) {
          bookingById.set(b.id, b);
        }

        const refundByBookingId = new Map<
          string,
          NonNullable<typeof refundsRes.data>[number]
        >();
        for (const rf of refundsRes.data || []) {
          if (rf.booking_id && !refundByBookingId.has(rf.booking_id)) {
            refundByBookingId.set(rf.booking_id, rf);
          }
        }

        const mappedBookings: MentorBooking[] = bookingRows.map((b) => {
          const attRows = (attendanceRes.data || []).filter(
            (a) => a.booking_id === b.id
          );
          const studentJoin = attRows.find((a) => a.role === "student");
          const mentorJoin = attRows.find((a) => a.role === "mentor");
          const linkedReport = reportByBookingId.get(b.id);
          const linkedRefund = refundByBookingId.get(b.id);
          const counterpart = counterpartByBookingId.get(b.id);
          const bExt = b as Record<string, unknown>;
          const hasSharedResume = Boolean(b.candidate_resume_url || counterpart?.has_resume);
          const mappedReportStatus: MentorBooking["reportStatus"] =
            linkedReport?.report_status === "submitted"
              ? "Report delivered"
              : linkedReport?.report_status === "revision_requested"
              ? "Revision requested"
              : b.status.startsWith("cancelled") || b.status === "refunded"
              ? "Not applicable"
              : b.status === "completed"
              ? "Report pending"
              : "Awaiting session";

          return {
            id: b.id,
            bookingRef: b.booking_ref,
            serviceId: b.service_code,
            bookingMode: b.booking_ref.includes("SM") ? "Smart Match" : "Direct",
            studentName: (b as Record<string, unknown>).is_anonymous_mode
              ? `${String((b as Record<string, unknown>).candidate_alias || `Candidate #${b.id.slice(0, 4).toUpperCase()}`)} (Anonymous)`
              : counterpart?.full_name ||
                studentNameMap.get(b.student_id) ||
                "DreamX Candidate",
            studentSegment: counterpart?.career_stage || "Candidate",
            targetRole: counterpart?.target_role || "Engineering Role",
            targetDomain: counterpart?.target_domain || "Software Engineering",
            sessionGoal: b.pre_session_notes || "",
            studentLinkedinUrl: (b as Record<string, unknown>).is_anonymous_mode ? null : (counterpart?.linkedin_url || null),
            studentGithubUrl: (b as Record<string, unknown>).is_anonymous_mode ? null : (counterpart?.github_url || null),
            studentPortfolioUrl: (b as Record<string, unknown>).is_anonymous_mode ? null : (counterpart?.portfolio_url || null),
            hasResume: (b as Record<string, unknown>).is_anonymous_mode
              ? Boolean((b as Record<string, unknown>).redacted_resume_path)
              : hasSharedResume,
            prepBriefStatus: (prepBriefByBookingId.get(b.id)?.status as MentorBooking["prepBriefStatus"]) || "pending",
            prepBrief: prepBriefByBookingId.get(b.id)
              ? {
                  targetRole: String(prepBriefByBookingId.get(b.id)?.target_role || ""),
                  topQuestions: Array.isArray(prepBriefByBookingId.get(b.id)?.top_questions)
                    ? (prepBriefByBookingId.get(b.id)?.top_questions as string[])
                    : [],
                  serviceSpecificAnswers:
                    (prepBriefByBookingId.get(b.id)?.service_specific_answers as Record<string, string>) || {},
                  status: String(prepBriefByBookingId.get(b.id)?.status || "pending"),
                  exceptionReason:
                    (prepBriefByBookingId.get(b.id)?.exception_reason as string | null) || null,
                }
              : null,
            scheduledDate: formatDateYMD(b.session_start),
            scheduledTime: formatTimeHM(b.session_start),
            durationMinutes: b.duration_minutes,
            status: mapBookingStatus(b.status, b.session_start),
            rawStatus: b.status,
            amountPaise: b.amount_paise,
            paymentStatus:
              linkedRefund?.status === "completed"
                ? "Refund Completed"
                : linkedRefund || b.payment_status === "refunded"
                ? "Refund Initiated"
                : b.payment_status === "captured"
                ? "Verified"
                : "Pending",
            joinPermittedByServer: b.status === "confirmed" || b.status === "in_progress",
            meetingProviderLabel: "Video Session Link",
            meetingUrl: b.meeting_url,
            rescheduleCount: Number(bExt.reschedule_count ?? 0),
            rescheduledAt: (bExt.rescheduled_at as string | null) ?? null,
            originalSessionStartIso: (bExt.original_session_start as string | null) ?? null,
            cancelledByRole: (bExt.cancelled_by_role as string | null) ?? null,
            cancellationOutcome: (bExt.cancellation_outcome as string | null) ?? null,
            cancellationReason: (bExt.cancellation_reason as string | null) ?? null,
            refundTracking: linkedRefund
              ? {
                  id: linkedRefund.id,
                  amountPaise: linkedRefund.amount_paise,
                  status: linkedRefund.status,
                  providerRefundId: linkedRefund.provider_refund_id,
                  refundArn: linkedRefund.refund_arn,
                  reason: linkedRefund.reason,
                }
              : null,
            attendance: {
              studentJoinedAt: studentJoin?.joined_at
                ? formatTimeHM(studentJoin.joined_at)
                : undefined,
              mentorJoinedAt: mentorJoin?.joined_at
                ? formatTimeHM(mentorJoin.joined_at)
                : undefined,
              completedAt:
                b.status === "completed" ? formatTimeHM(b.updated_at) : undefined,
            },
            authorizedDocuments: hasSharedResume
              ? [
                  {
                    id: `resume-${b.id}`,
                    title: b.candidate_resume_url
                      ? b.candidate_resume_url.split("/").pop() || "Candidate Resume PDF"
                      : "Candidate Profile Resume PDF",
                    type: "Candidate Resume",
                    signedUrlExpiresIn: "5m On-Demand Signed URL",
                    summaryPreview:
                      "Authorized for this session. Click View Resume (PDF) to open via signed URL.",
                  },
                ]
              : [],
            readinessContext: {
              overallScore: null,
              rubricVersion: "v3.0",
              lastAssessedDate: formatDateYMD(b.created_at),
              coverageLabel: "Candidate Profile",
              dimensions: [],
            },
            reportStatus: mappedReportStatus,
            reportId: linkedReport?.id,
            timeline: [],
          };
        });
        setBookings(mappedBookings);

        // Reports + Synthetic Pending Report Entries for completed bookings missing reports
        const reportRows = reportsRes.data || [];
        const mappedReports: SessionReport[] = reportRows.map((r) => {
          const b = bookingById.get(r.booking_id);
          const isSubmitted = r.report_status === "submitted";
          const svc = getServiceById(r.service_code);
          const rawScores =
            (r.rubric_scores as Record<string, number> | null) || {};
          const rawActions = Array.isArray(r.action_items)
            ? (r.action_items as Array<Record<string, unknown>>)
            : [];
          const rExt = r as Record<string, unknown>;

          return {
            id: r.id,
            bookingId: r.booking_id,
            bookingRef: b?.booking_ref || r.booking_id.slice(0, 8),
            serviceId: r.service_code,
            studentName: (b as Record<string, unknown> | undefined)?.is_anonymous_mode
              ? `${String((b as Record<string, unknown>).candidate_alias || "Candidate #ANON")} (Anonymous)`
              : studentNameMap.get(r.student_id) || "DreamX Candidate",
            studentSegment: "Candidate",
            targetRole: "Engineering Role",
            sessionDate: b ? formatDateYMD(b.session_start) : formatDateYMD(r.created_at),
            status:
              r.report_status === "revision_requested"
                ? "Revision requested"
                : isSubmitted
                ? r.is_late
                  ? "Report delayed"
                  : "Report delivered"
                : "Report pending",
            slaRemainingLabel: computeSlaRemainingLabel(
              r.sla_deadline_at,
              isSubmitted,
              r.is_late
            ),
            assessmentPurpose: svc.deliverableName,
            summary: r.summary_notes || "",
            rubricScores: Object.entries(rawScores).map(([label, rating], idx) => ({
              criterionId: `c-${idx}`,
              label,
              rating: Number(rating),
              observation: "",
            })),
            dimensionObservations: [],
            strengths: r.strengths || [],
            improvementAreas: r.growth_areas || [],
            actionPlan: rawActions.map((act, idx) => ({
              id: String(act.id || `act-${idx}`),
              action: String(act.action || act.task || act.title || ""),
              priority: (act.priority as "High" | "Medium" | "Low") || "Medium",
              timeframe: String(act.timeframe || act.due_in || "Within 7 days"),
            })),
            suggestedNextSteps: [],
            assessmentLimitations:
              "Structured advisory session evaluation based on provided session evidence.",
            versions: [
              {
                version: `v${Math.max(1, r.version)}`,
                createdAt: formatDateYMD(r.updated_at),
                authorName: displayName,
                changeNote:
                  r.report_status === "draft"
                    ? "Working draft saved"
                    : "Final report submitted",
              },
            ],
            verdict: (rExt.verdict as SessionReport["verdict"]) || null,
            verdictRationale: (rExt.verdict_rationale as string | null) || null,
            weaknessesJson: Array.isArray(rExt.weaknesses_json)
              ? (rExt.weaknesses_json as SessionReport["weaknessesJson"])
              : [],
          };
        });

        // Add any completed bookings that don't yet have a session_reports row
        for (const b of bookingRows) {
          if (b.status === "completed" && !reportByBookingId.has(b.id)) {
            const svc = getServiceById(b.service_code);
            const slaDeadline = new Date(
              new Date(b.session_end).getTime() + 48 * 60 * 60 * 1000
            ).toISOString();
            mappedReports.unshift({
              id: `pending-${b.id}`,
              bookingId: b.id,
              bookingRef: b.booking_ref,
              serviceId: b.service_code,
              studentName: (b as Record<string, unknown>).is_anonymous_mode
                ? `${String((b as Record<string, unknown>).candidate_alias || `Candidate #${b.id.slice(0, 4).toUpperCase()}`)} (Anonymous)`
                : studentNameMap.get(b.student_id) || "DreamX Candidate",
              studentSegment: "Candidate",
              targetRole: "Engineering Role",
              sessionDate: formatDateYMD(b.session_start),
              status: "Report pending",
              slaRemainingLabel: computeSlaRemainingLabel(
                slaDeadline,
                false,
                false
              ),
              assessmentPurpose: svc.deliverableName,
              summary: "",
              rubricScores: [],
              dimensionObservations: [],
              strengths: [],
              improvementAreas: [],
              actionPlan: [],
              suggestedNextSteps: [],
              assessmentLimitations:
                "48h deliverable SLA pending submission.",
              versions: [],
            });
          }
        }
        setReports(mappedReports);

        // Settlements Ledger
        const mappedLedger: FinancialLedgerRecord[] = (
          settlementsRes.data || []
        ).map((s) => {
          const b = bookingById.get(s.booking_id);
          const svc = getServiceById(b?.service_code || "S01");
          const listBasis = b
            ? Math.max(svc.listPricePaise, s.gross_amount_paise)
            : s.gross_amount_paise;
          return {
            id: s.id,
            bookingRef: b?.booking_ref || s.booking_id.slice(0, 8),
            serviceId: b?.service_code || "S01",
            studentName: (b as Record<string, unknown> | undefined)?.is_anonymous_mode
              ? `${String((b as Record<string, unknown>).candidate_alias || "Candidate #ANON")} (Anonymous)`
              : (b && studentNameMap.get(b.student_id)) || "DreamX Candidate",
            completedDate: b
              ? formatDateYMD(b.session_start)
              : formatDateYMD(s.created_at),
            grossListedPricePaise: listBasis,
            studentAppliedDiscountLabel:
              b && b.amount_paise < listBasis
                ? "Platform Discount Absorbed by DreamX"
                : "Standard List Price",
            studentPaidPaise: b?.amount_paise ?? s.gross_amount_paise,
            mentorCalculationBasisPaise: listBasis,
            adjustmentPaise: -s.tds_deduction_paise,
            verificationStatus:
              s.payout_status === "forfeited"
                ? "Refund Completed"
                : "Provider Webhook Verified",
            settlementStatus: mapSettlementLabel(s.payout_status),
          };
        });
        setLedger(mappedLedger);

        // Referral Acquisition Commissions (+5% direct / +2.5% cross)
        const { data: commRows } = await supabase
          .from("referral_reward_ledger" as never)
          .select("id, commission_kind, amount_paise, status, created_at")
          .eq("beneficiary_user_id", uid)
          .eq("reward_type", "mentor_commission_inr")
          .order("created_at", { ascending: false });
        setMentorReferralCommissions(
          ((commRows || []) as Array<Record<string, unknown>>).map((r) => ({
            id: String(r.id),
            commissionKind: String(r.commission_kind || "mentor_direct_5pct"),
            amountPaise: Number(r.amount_paise || 0),
            status: String(r.status || "pending_completion"),
            createdAt: String(r.created_at || new Date().toISOString()),
          }))
        );

        // Smart Match Dispatches + Requests
        const dispatches = dispatchesRes.data || [];
        const reqIds = Array.from(
          new Set(dispatches.map((d) => d.request_id).filter(Boolean))
        );
        const reqRes =
          reqIds.length > 0
            ? await supabase
                .from("smart_match_requests")
                .select("*")
                .in("id", reqIds)
            : { data: [] };
        const reqById = new Map<
          string,
          NonNullable<typeof reqRes.data>[number]
        >();
        for (const r of reqRes.data || []) {
          reqById.set(r.id, r);
        }

        const nextMetaMap: Record<
          string,
          {
            dispatchId: string;
            requestId: string;
            serviceId: string;
            windows: Array<{ id: string; label: string; startIso: string; endIso?: string; isSameDay?: boolean }>;
          }
        > = {};

        const mappedOffers: DispatchOffer[] = dispatches.map((d) => {
          const reqRow = reqById.get(d.request_id);
          const svc = getServiceById(reqRow?.service_code || "S01");
          const windows = parseSmartMatchWindows(
            reqRow?.preferred_windows,
            svc.durationMinutes
          );

          nextMetaMap[d.id] = {
            dispatchId: d.id,
            requestId: d.request_id,
            serviceId: reqRow?.service_code || "S01",
            windows,
          };

          const rawReasons = Array.isArray(reqRow?.match_reasons)
            ? (reqRow.match_reasons as string[])
            : [`Match score ${d.match_score}/100`];

          const mappedOfferStatus: DispatchOffer["status"] =
            d.status === "accepted"
              ? "Accepted"
              : d.status === "declined" || d.status === "expired"
              ? "Declined"
              : d.status === "missed"
              ? "Already Claimed"
              : "Pending";

          const ageMinutes = Math.max(
            0,
            Math.round(
              (Date.now() - new Date(d.created_at).getTime()) / (1000 * 60)
            )
          );
          const expiresMinutes = reqRow?.timeout_at
            ? Math.max(
                0,
                Math.round(
                  (new Date(reqRow.timeout_at).getTime() - Date.now()) /
                    (1000 * 60)
                )
              )
            : 30;

          const reqExt = (reqRow || {}) as Record<string, unknown>;
          const offeredAmountPaise = Number(reqRow?.amount_paise || 0);
          const catalogPricePaise = Number(
            reqExt.catalog_price_paise || offeredAmountPaise || 0
          );
          const pricingMode =
            reqExt.pricing_mode === "custom_offer" ? "custom_offer" : "fixed";
          const issueText = String(
            reqExt.issue_summary || reqRow?.pre_session_notes || ""
          ).trim();

          return {
            id: d.id,
            requestCode: reqRow?.request_ref || d.request_id.slice(0, 8),
            serviceId: reqRow?.service_code || "S01",
            studentAlias: reqExt.is_anonymous_mode
              ? `${String(reqExt.candidate_alias || "Candidate #ANON")} (Anonymous Mode)`
              : "Verified Candidate",
            studentSegment: reqRow?.target_role || "Tech Candidate",
            targetDomain: reqRow?.target_role || "Software Engineering",
            goalSummary:
              issueText ||
              `Smart Match request for ${reqRow?.service_code || "Mentorship"}`,
            issueSummary: issueText || undefined,
            sessionContextNote: reqRow?.pre_session_notes || "",
            offeredAmountPaise: offeredAmountPaise || undefined,
            catalogPricePaise: catalogPricePaise || undefined,
            pricingMode,
            preferredWindows: windows.map((w) => ({
              id: w.id,
              label: w.label,
              dateIso: w.startIso,
              isSameDay: w.isSameDay,
            })),
            wave: d.wave === 2 ? "Wave 2" : "Wave 1",
            minutesSinceRequest: ageMinutes,
            expiresInMinutes: expiresMinutes,
            matchReasons: rawReasons,
            matchingRuleVersion: "v3.0",
            status: mappedOfferStatus,
          };
        });
        setDispatchMetaById(nextMetaMap);
        setDispatchOffers(mappedOffers);

        // Live Notifications
        setNotifications(
          (notifsRes.data || []).map((n) => ({
            id: n.id,
            title: n.title,
            description: n.body,
            timestamp: formatDateYMD(n.created_at),
            unread: !n.read,
            category: n.type.includes("dispatch")
              ? "dispatch"
              : n.type.includes("report")
              ? "report"
              : n.type.includes("verif")
              ? "verification"
              : "booking",
            targetRoute: n.type.includes("dispatch")
              ? "dispatch"
              : n.type.includes("report")
              ? "reports"
              : n.type.includes("verif")
              ? "verification"
              : "overview",
          }))
        );

        // Support Tickets
        setSupportTickets(
          (ticketsRes.data || []).map((t) => ({
            id: t.id,
            ticketRef: t.ticket_ref,
            category: t.category,
            subject: t.subject,
            description: t.description,
            priority: t.priority,
            status: t.status,
            slaDeadlineAt: t.sla_target_response,
            resolvedAt: t.resolved_at,
            createdAt: t.created_at,
          }))
        );
      } catch (err) {
        console.error("Failed to hydrate mentor workspace:", err);
        showToast("Unable to sync some workspace records.", "warning");
      } finally {
        setIsLoadingWorkspace(false);
        setIsRefreshing(false);
      }
    },
    [supabase, user, showToast]
  );

  React.useEffect(() => {
    void loadWorkspaceData(false);
  }, [loadWorkspaceData]);

  // Navigation Helper across child views
  const handleNavigate = React.useCallback(
    (route: string, recordId?: string) => {
      if ((VALID_TABS as readonly string[]).includes(route)) {
        const nextTab = route as MentorTab;
        setActiveTab(nextTab);
        if (nextTab === "bookings") {
          if (recordId) setSelectedBookingId(recordId);
        } else if (nextTab === "sessions") {
          setSelectedBookingId(recordId);
        } else if (nextTab === "reports") {
          if (recordId) setSelectedReportId(recordId);
        } else if (nextTab === "dispatch") {
          if (recordId) setHighlightedOfferId(recordId);
        }
      }
    },
    []
  );

  // Action Handlers (100% Real Server Mutations)
  const handleToggleServiceSetting = async (
    serviceId: string,
    key: "activeForBookings" | "directBookingEnabled" | "smartMatchEnabled",
    nextValue: boolean
  ) => {
    try {
      const res = await fetch("/api/mentor/services/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serviceCode: serviceId, [key]: nextValue }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to update service toggle.", "danger");
        return;
      }
      showToast(
        `${serviceId} booking visibility updated successfully.`,
        "success"
      );
      await loadWorkspaceData(true);
    } catch {
      showToast("Network error updating service toggle.", "danger");
    }
  };

  const handleSaveAvailability = async (
    slots: WeeklySlot[],
    prefs?: {
      isAcceptingDirectBookings?: boolean;
      isAcceptingSmartMatch?: boolean;
    }
  ) => {
    try {
      const payloadSlots = slots.map((s) => ({
        dayOfWeek: DAY_NAME_TO_INT[s.dayOfWeek] ?? 1,
        startTime: s.startTime,
        endTime: s.endTime,
        isActive: s.enabled,
      }));
      const res = await fetch("/api/mentor/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slots: payloadSlots,
          ...prefs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to save availability.", "danger");
        return;
      }
      showToast("Availability rules saved cleanly.", "success");
      await loadWorkspaceData(true);
    } catch {
      showToast("Network error saving availability.", "danger");
    }
  };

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
        return { ok: false, error: data.error || "Failed to add exception." };
      }
      showToast(`Saved exception for ${payload.exceptionDate}.`, "success");
      await loadWorkspaceData(true);
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error saving exception." };
    }
  };

  const handleDeleteException = async (exceptionId: string) => {
    try {
      const res = await fetch(
        `/api/mentor/availability?exceptionId=${encodeURIComponent(exceptionId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        showToast("Date exception removed.", "info");
        await loadWorkspaceData(true);
      }
    } catch {
      showToast("Unable to remove exception.", "danger");
    }
  };

  const handleUploadDocument = async (formData: FormData) => {
    try {
      const res = await fetch("/api/mentor/verification/documents", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || "Upload failed." };
      }
      showToast("Verification document uploaded cleanly.", "success");
      await loadWorkspaceData(true);
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error uploading document." };
    }
  };

  const handleSubmitStandingAppeal = async (appealText: string) => {
    try {
      const res = await fetch("/api/mentor/standing/appeal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appealText }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || "Failed to submit appeal." };
      }
      showToast("Standing appeal submitted to Trust Desk.", "success");
      await loadWorkspaceData(true);
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error submitting standing appeal." };
    }
  };

  const handleClaimOffer = async (
    offerId: string,
    chosenWindowKey: string
  ): Promise<"accepted" | "already_claimed"> => {
    const meta = dispatchMetaById[offerId];
    if (!meta) return "already_claimed";

    const chosen =
      meta.windows.find(
        (w) => w.id === chosenWindowKey || w.label === chosenWindowKey
      ) || meta.windows[0];
    const svc = getServiceById(meta.serviceId);
    const startMs = chosen
      ? new Date(chosen.startIso).getTime()
      : Date.now() + 60 * 60 * 1000;
    const sessionStart = new Date(startMs).toISOString();
    const sessionEnd = chosen?.endIso
      ? new Date(chosen.endIso).toISOString()
      : new Date(startMs + svc.durationMinutes * 60 * 1000).toISOString();

    try {
      const res = await fetch("/api/smart-match/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: meta.requestId,
          sessionStart,
          sessionEnd,
        }),
      });
      const data = await res.json();
      if (res.status === 409 || String(data.error).includes("ALREADY")) {
        showToast("Offer was already claimed by another mentor.", "warning");
        await loadWorkspaceData(true);
        return "already_claimed";
      }
      if (!res.ok) {
        showToast(data.error || "Failed to claim Smart Match offer.", "danger");
        return "already_claimed";
      }
      showToast("Smart Match offer claimed! Session confirmed.", "success");
      await loadWorkspaceData(true);
      return "accepted";
    } catch {
      showToast("Network error claiming offer.", "danger");
      return "already_claimed";
    }
  };

  const handleDeclineOffer = async (offerId: string) => {
    const meta = dispatchMetaById[offerId];
    try {
      const res = await fetch("/api/smart-match/decline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dispatchId: meta?.dispatchId || offerId,
          requestId: meta?.requestId,
        }),
      });
      if (res.ok) {
        showToast("Dispatch offer declined.", "info");
        await loadWorkspaceData(true);
      }
    } catch {
      showToast("Unable to decline offer.", "danger");
    }
  };

  const handleMentorCancelBooking = async (
    bookingId: string,
    reason: string
  ) => {
    try {
      const res = await fetch("/api/cancellation/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to cancel booking.", "danger");
        return;
      }
      showToast("Booking cancellation processed under policy.", "warning");
      await loadWorkspaceData(true);
    } catch {
      showToast("Network error cancelling booking.", "danger");
    }
  };

  const handleRecordMentorJoin = async (bookingId: string) => {
    try {
      const res = await fetch("/api/attendance/mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, status: "joined" }),
      });
      if (!res.ok) {
        const data = await res.json();
        showToast(data.error || "Failed to mark attendance.", "danger");
        return;
      }
      showToast("Session check-in recorded.", "success");
      await loadWorkspaceData(true);
    } catch {
      showToast("Network error marking check-in.", "danger");
    }
  };

  const handleMarkSessionCompleted = async (bookingId: string) => {
    try {
      const res = await fetch("/api/mentor/sessions/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to complete session.", "danger");
        return;
      }
      showToast(
        "Session marked completed. Submit your 48h deliverable report to release escrow.",
        "success"
      );
      await loadWorkspaceData(true);
    } catch {
      showToast("Network error completing session.", "danger");
    }
  };

  const handleSaveOrSubmitReport = async (
    bookingId: string,
    payload: ReportSavePayload,
    submitFinal: boolean
  ) => {
    try {
      const res = await fetch("/api/reports/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          rubricScores: payload.rubricScores || { "Overall Quality": 4 },
          summaryNotes: payload.summary,
          strengths: payload.strengths || [],
          growthAreas: payload.growthAreas || [],
          actionItems: payload.actionItems || [],
          templateKey: payload.templateKey || null,
          structuredSections: payload.structuredSections || {},
          verdict: payload.verdict || null,
          verdictRationale: payload.verdictRationale || null,
          strengthsJson: payload.strengthsJson || [],
          weaknessesJson: payload.weaknessesJson || [],
          aiCheckUsed: Boolean(payload.aiCheckUsed),
          aiQualityAudit: payload.aiQualityAudit || null,
          aiOverridesJson: payload.aiOverridesJson || [],
          isDraft: !submitFinal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to save session report.", "danger");
        return;
      }
      showToast(
        submitFinal
          ? "Final report submitted! 80% net settlement eligible for payout."
          : "Report draft saved to server.",
        "success"
      );
      await loadWorkspaceData(true);
    } catch {
      showToast("Network error saving session report.", "danger");
    }
  };

  const handleCreateSupportTicket = async (payload: {
    category: string;
    subject: string;
    description: string;
    priority: "low" | "normal" | "high" | "urgent";
  }) => {
    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || "Unable to create ticket." };
      }
      showToast("Support ticket created successfully.", "success");
      await loadWorkspaceData(true);
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error creating ticket." };
    }
  };

  const markNotificationRead = async (notifId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, unread: false } : n))
    );
    await supabase
      .from("notifications")
      .update({ read: true })
      .eq("id", notifId);
  };

  // Live Badge Counters
  const pendingOffersCount = dispatchOffers.filter(
    (o) => o.status === "Pending"
  ).length;
  const pendingReportsCount = reports.filter(
    (r) =>
      r.status === "Report pending" ||
      r.status === "Revision requested" ||
      r.status === "Report delayed"
  ).length;
  const upcomingBookingsCount = bookings.filter(
    (b) => b.status === "Confirmed" || b.status === "Ready to Join"
  ).length;
  const unreadNotifsCount = notifications.filter((n) => n.unread).length;
  const openTicketsCount = supportTickets.filter(
    (t) => t.status !== "resolved" && t.status !== "closed"
  ).length;

  const approvedServicesCount = serviceApprovals.filter(
    (s) => s.status === "Approved"
  ).length;

  const navItems: Array<{
    id: MentorTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    badgeTone?: "emerald" | "indigo" | "amber" | "rose" | "neutral";
  }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    {
      id: "verification",
      label: "Verification",
      icon: ShieldCheck,
      badge: isApplicantMode ? "Pending" : "Verified",
      badgeTone: isApplicantMode ? "amber" : "emerald",
    },
    {
      id: "services",
      label: "My Services",
      icon: Grid,
      badge: approvedServicesCount > 0 ? `${approvedServicesCount} Active` : undefined,
      badgeTone: "neutral",
    },
    { id: "availability", label: "Availability", icon: Calendar },
    {
      id: "dispatch",
      label: "Smart Match",
      icon: Zap,
      badge: pendingOffersCount || undefined,
      badgeTone: "amber",
    },
    {
      id: "bookings",
      label: "Bookings",
      icon: CalendarCheck,
      badge: upcomingBookingsCount || undefined,
      badgeTone: "neutral",
    },
    { id: "sessions", label: "Live Console", icon: Video },
    {
      id: "reports",
      label: "Reports (48h)",
      icon: FileCheck2,
      badge: pendingReportsCount || undefined,
      badgeTone: "rose",
    },
    { id: "earnings", label: "Earnings & Escrow", icon: Wallet },
    { id: "referrals", label: "Referrals & Badges", icon: Gift },
    { id: "performance", label: "Performance", icon: BarChart3 },
    { id: "advancement", label: "Advancement", icon: Award },
  ];

  // Filter lists by optional top search query cleanly
  const q = searchQuery.trim().toLowerCase();
  const filteredBookings = q
    ? bookings.filter(
        (b) =>
          b.studentName.toLowerCase().includes(q) ||
          b.bookingRef.toLowerCase().includes(q) ||
          b.serviceId.toLowerCase().includes(q)
      )
    : bookings;

  const initials = (profile.displayName || "DX")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const viewProfileHref =
    rawMentorProfile && typeof rawMentorProfile.slug === "string" && rawMentorProfile.slug
      ? `/mentors/${rawMentorProfile.slug}`
      : user?.id
      ? `/mentors/${user.id}`
      : "/mentors";

  const tierLabel =
    rawMentorProfile && typeof rawMentorProfile.tier === "string" && rawMentorProfile.tier
      ? rawMentorProfile.tier
      : "Tier 1";

  return (
    <div className="min-h-screen w-full bg-[#FCF9F8] text-[#1C1B1B] flex">
      {/* Left Navigation Sidebar (DreamX Calm Horizon Locked Shell) */}
      <aside
        className={`${
          sidebarCollapsed ? "w-20" : "w-60"
        } shrink-0 border-r border-[#E7E7EB] bg-white flex flex-col justify-between transition-all duration-200 hidden md:flex sticky top-0 h-screen`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="h-16 px-4 border-b border-[#E7E7EB] flex items-center justify-between shrink-0">
            <Link href="/mentor" className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-lg bg-[#5145CD] flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-xs shadow-[#5145CD]/25">
                DX
              </div>
              {!sidebarCollapsed && (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-bold text-[#171717] tracking-tight truncate">
                    DreamX
                  </span>
                  <span className="rounded-md bg-[#EEF2FF] border border-[#C7D2FE] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#3828B5]">
                    MENTOR
                  </span>
                </div>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="rounded-lg p-1.5 text-[#71717A] hover:bg-[#F7F7F8] hover:text-[#171717] cursor-pointer"
              aria-label="Toggle sidebar"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Nav Menu */}
          <nav className="p-2.5 space-y-0.5 overflow-y-auto flex-1" aria-label="Mentor Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const pillCls =
                item.badgeTone === "emerald"
                  ? "bg-emerald-50 text-[#16834A] border border-emerald-200"
                  : item.badgeTone === "amber"
                  ? "bg-amber-50 text-[#A7670B] border border-amber-200"
                  : item.badgeTone === "rose"
                  ? "bg-rose-50 text-[#BA1A1A] border border-rose-200"
                  : item.badgeTone === "indigo"
                  ? "bg-[#EEF2FF] text-[#3828B5] border border-[#C7D2FE]"
                  : "bg-[#F7F7F8] text-[#52525B] border border-[#E7E7EB]";

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`tactile w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#EEF2FF] text-[#3828B5] font-semibold"
                      : "text-[#474554] hover:bg-[#F7F7F8] hover:text-[#171717]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-[#5145CD]" : "text-[#71717A]"
                      }`}
                    />
                    {!sidebarCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </span>
                  {!sidebarCollapsed && item.badge !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold leading-none tabular-nums shrink-0 ${pillCls}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Pinned Sidebar Footer (Dispatch Ready + Mentor Identity + Support Desk & Settings) */}
        <div className="p-2.5 border-t border-[#E7E7EB] space-y-2 shrink-0 bg-white">
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setActiveTab("availability")}
              className={`w-full text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                !isApplicantMode && isAcceptingSmartMatch
                  ? "border-emerald-200 bg-emerald-50/55 hover:bg-emerald-50"
                  : "border-[#E7E7EB] bg-[#F7F7F8] hover:bg-zinc-100"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      !isApplicantMode && isAcceptingSmartMatch
                        ? "bg-[#16834A] animate-pulse"
                        : "bg-amber-500"
                    }`}
                  />
                  <span
                    className={`text-[11px] font-bold ${
                      !isApplicantMode && isAcceptingSmartMatch
                        ? "text-[#16834A]"
                        : "text-[#171717]"
                    }`}
                  >
                    {isApplicantMode
                      ? "Applicant Mode"
                      : isAcceptingSmartMatch
                      ? "Dispatch Ready"
                      : "Dispatch Paused"}
                  </span>
                </div>
                <span
                  className={`inline-flex h-4 w-7 items-center rounded-full px-0.5 transition-colors ${
                    !isApplicantMode && isAcceptingSmartMatch
                      ? "bg-[#16834A] justify-end"
                      : "bg-zinc-300 justify-start"
                  }`}
                >
                  <span className="h-3 w-3 rounded-full bg-white shadow-2xs" />
                </span>
              </div>
              <p className="mt-0.5 text-[10px] text-[#52525B] truncate">
                {isApplicantMode
                  ? "Verify pedigree to unlock Waves"
                  : isAcceptingSmartMatch
                  ? "Accepting Waves 1 & 2"
                  : "Click to resume Smart Match"}
              </p>
            </button>
          )}

          <div className="flex items-center gap-2.5 px-1.5 py-1">
            <div className="h-8 w-8 rounded-full bg-[#EEF2FF] text-[#3828B5] border border-[#C7D2FE] flex items-center justify-center text-xs font-bold shrink-0">
              {initials}
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#171717] truncate">
                  {profile.displayName}
                </div>
                <div className="text-[10px] text-[#71717A] truncate">
                  {(profile.verifiedCompany || profile.currentRoleLabel) + ` · ${tierLabel}`}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              title="Sign Out"
              className="rounded-lg p-1.5 text-[#71717A] hover:text-[#BA1A1A] hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>

          {!sidebarCollapsed && (
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#E7E7EB]">
              <button
                type="button"
                onClick={() => setActiveTab("support")}
                className={`tactile flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  activeTab === "support"
                    ? "bg-[#EEF2FF] text-[#3828B5]"
                    : "text-[#52525B] hover:bg-[#F7F7F8] hover:text-[#171717]"
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Support Desk</span>
                {openTicketsCount > 0 && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5145CD]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("settings")}
                className={`tactile flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  activeTab === "settings"
                    ? "bg-[#EEF2FF] text-[#3828B5]"
                    : "text-[#52525B] hover:bg-[#F7F7F8] hover:text-[#171717]"
                }`}
              >
                <Settings className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Settings</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky 64px Top Utility Bar (Single Clean Row) */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E7E7EB] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {/* Mobile Tab Switcher */}
            <select
              value={activeTab}
              onChange={(e) => handleNavigate(e.target.value)}
              className="md:hidden rounded-lg border border-[#E7E7EB] bg-[#F7F7F8] px-2.5 py-1.5 text-xs font-semibold text-[#171717]"
              aria-label="Mobile navigation"
            >
              {navItems.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
              <option value="support">Support Desk</option>
              <option value="settings">Settings</option>
            </select>

            <div className="relative hidden sm:block flex-1 max-w-lg min-w-[200px]">
              <Search className="h-3.5 w-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump or search bookings, candidates, offers"
                className="w-full h-9 rounded-lg border border-[#E7E7EB] bg-[#F7F7F8] pl-9 pr-11 text-xs text-[#171717] placeholder:text-[#71717A] focus:border-[#5145CD] focus:bg-white focus:outline-none transition-colors"
              />
              <span className="inline-flex items-center rounded border border-[#E7E7EB] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#71717A] absolute right-2 top-1/2 -translate-y-1/2">
                ⌘K
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[#E7E7EB] bg-[#F7F7F8] px-3 py-1.5 text-[11px] font-medium font-mono text-[#52525B] whitespace-nowrap tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-[#16834A]" />
              <span>Asia/Kolkata (IST)</span>
            </span>

            <Link
              href={viewProfileHref}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[#E7E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#F7F7F8] transition-colors whitespace-nowrap"
            >
              <span>Public Profile</span>
              <ExternalLink className="h-3 w-3 text-[#71717A]" />
            </Link>

            <button
              type="button"
              onClick={() => void loadWorkspaceData(true)}
              disabled={isRefreshing}
              title="Refresh workspace data"
              className="rounded-lg border border-[#E7E7EB] bg-white p-2 text-[#52525B] hover:text-[#171717] hover:bg-[#F7F7F8] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
            </button>

            {/* Notifications Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications((v) => !v)}
                className="relative rounded-lg border border-[#E7E7EB] bg-white p-2 text-[#52525B] hover:text-[#171717] hover:bg-[#F7F7F8] cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-3.5 w-3.5" />
                {unreadNotifsCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] rounded-full bg-[#BA1A1A] px-1 text-[10px] font-bold text-white flex items-center justify-center">
                    {unreadNotifsCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl bg-white border border-[#E7E7EB] shadow-lg p-3 z-50 space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E7E7EB]">
                    <span className="text-xs font-bold text-[#171717]">
                      Notifications ({notifications.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      className="text-[#71717A] hover:text-[#171717]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#71717A]">
                      No notifications yet.
                    </p>
                  ) : (
                    <div className="max-h-72 overflow-y-auto space-y-1.5">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            void markNotificationRead(n.id);
                            handleNavigate(n.targetRoute);
                            setShowNotifications(false);
                          }}
                          className={`w-full text-left rounded-lg p-2.5 text-xs transition-colors ${
                            n.unread
                              ? "bg-[#EEF2FF] border border-[#C7D2FE]"
                              : "bg-[#F7F7F8] hover:bg-zinc-100"
                          }`}
                        >
                          <div className="font-semibold text-[#171717]">
                            {n.title}
                          </div>
                          <div className="text-[11px] text-[#52525B] mt-0.5 line-clamp-2">
                            {n.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setHelpModalOpen(true)}
              className="hidden sm:inline-flex rounded-lg border border-[#E7E7EB] bg-white p-2 text-[#52525B] hover:text-[#171717] hover:bg-[#F7F7F8] cursor-pointer"
              title="Operating Policy Quick Guide"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className="inline-flex items-center gap-2 rounded-full border border-[#E7E7EB] bg-[#F7F7F8] pl-1 pr-3 py-1 text-xs font-semibold text-[#171717] hover:bg-white transition-colors cursor-pointer"
            >
              <span className="h-6 w-6 rounded-full bg-[#EEF2FF] text-[#3828B5] flex items-center justify-center text-[10px] font-bold">
                {initials}
              </span>
              <span className="hidden md:inline truncate max-w-[110px]">
                {profile.displayName}
              </span>
            </button>
          </div>
        </header>

        {/* Standing Notice Banner */}
        {accountStatus !== "active" && (
          <div className="bg-rose-50 border-b border-rose-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>
                <strong>Account Standing: {accountStatus.toUpperCase()}</strong>
                {statusReason ? ` — ${statusReason}` : ""}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("verification")}
              className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
            >
              View Standing & Appeal
            </button>
          </div>
        )}

        {/* Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {isLoadingWorkspace ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((k) => (
                <ShimmerCardSkeleton key={k} />
              ))}
            </div>
          ) : (
            <PageTransition transitionKey={activeTab}>
              {activeTab === "overview" && (
                <OverviewView
                  profile={profile}
                  isApplicantMode={isApplicantMode}
                  trustPillars={trustPillars}
                  serviceApprovals={serviceApprovals}
                  dispatchOffers={dispatchOffers}
                  bookings={filteredBookings}
                  reports={reports}
                  ledger={ledger}
                  completedSessionsCount={completedSessionsCount}
                  averageRating={averageRating}
                  reviewCount={reviewCount}
                  fairnessSnapshot={fairnessSnapshot}
                  onNavigate={handleNavigate}
                />
              )}

              {activeTab === "verification" && (
                <VerificationView
                  profile={profile}
                  accountStatus={accountStatus}
                  statusReason={statusReason}
                  isApplicantMode={isApplicantMode}
                  trustPillars={trustPillars}
                  serviceApprovals={serviceApprovals}
                  documents={verificationDocuments}
                  verificationEvents={verificationEvents}
                  standingActions={standingActions}
                  onUploadDocument={handleUploadDocument}
                  onSubmitStandingAppeal={handleSubmitStandingAppeal}
                  onNavigate={handleNavigate}
                />
              )}

              {activeTab === "services" && (
                <ServicesView
                  isApplicantMode={isApplicantMode}
                  pedigreeApproved={pedigreeApproved}
                  accountStatus={accountStatus}
                  hasActiveAvailability={weeklySlots.some((s) => s.enabled)}
                  serviceApprovals={serviceApprovals}
                  serviceAssessments={serviceAssessments}
                  customServices={customServices}
                  customPricingByCode={customPricingByCode}
                  onToggleServiceSetting={handleToggleServiceSetting}
                  onNavigate={handleNavigate}
                />
              )}

              {activeTab === "availability" && (
                <AvailabilityView
                  weeklySlots={weeklySlots}
                  exceptions={exceptions}
                  bookings={filteredBookings}
                  isAcceptingDirectBookings={isAcceptingDirectBookings}
                  isAcceptingSmartMatch={isAcceptingSmartMatch}
                  onSaveAvailability={handleSaveAvailability}
                  onAddException={handleAddException}
                  onDeleteException={handleDeleteException}
                />
              )}

              {activeTab === "dispatch" && (
                <div className="space-y-6">
                  <AsyncRoastQueuePanel onSubmitted={() => loadWorkspaceData(true)} />
                  <DispatchView
                    isApplicantMode={isApplicantMode}
                    offers={dispatchOffers}
                    highlightedOfferId={highlightedOfferId}
                    onClaimOffer={handleClaimOffer}
                    onDeclineOffer={handleDeclineOffer}
                    onNavigate={handleNavigate}
                  />
                </div>
              )}

              {activeTab === "bookings" && (
                <BookingsView
                  bookings={filteredBookings}
                  initialSelectedBookingId={selectedBookingId}
                  onNavigate={handleNavigate}
                  onMentorCancelBooking={handleMentorCancelBooking}
                />
              )}

              {activeTab === "sessions" && (
                <SessionConsoleView
                  bookings={filteredBookings}
                  reports={reports}
                  selectedBookingId={selectedBookingId}
                  mentorName={profile.displayName}
                  onSelectBooking={setSelectedBookingId}
                  onExitWorkspace={() => setSelectedBookingId(undefined)}
                  onRecordMentorJoin={handleRecordMentorJoin}
                  onMarkSessionCompleted={handleMarkSessionCompleted}
                  onSaveOrSubmitReport={handleSaveOrSubmitReport}
                  onNavigateToReport={(reportId) => {
                    if (reportId) setSelectedReportId(reportId);
                    setActiveTab("reports");
                  }}
                />
              )}

              {activeTab === "reports" && (
                <ReportsView
                  reports={reports}
                  mentorName={profile.displayName}
                  initialReportId={selectedReportId}
                  rightRailSlot={
                    <>
                      {user?.id && (
                        <FixVerificationQueuePanel
                          mentorId={user.id}
                          onCompleted={() => loadWorkspaceData(true)}
                        />
                      )}
                      <AsyncRoastQueuePanel onSubmitted={() => loadWorkspaceData(true)} />
                    </>
                  }
                  onOpenBookingInConsole={(bId) => {
                    setSelectedBookingId(bId);
                    setActiveTab("sessions");
                  }}
                  onSaveOrSubmitReport={handleSaveOrSubmitReport}
                  onNavigate={handleNavigate}
                />
              )}

              {activeTab === "earnings" && (
                <EarningsView
                  ledger={ledger}
                  referralCommissions={mentorReferralCommissions}
                  onExportStatementToast={(msg) => showToast(msg, "success")}
                />
              )}

              {activeTab === "referrals" && (
                <ReferralsBadgesView
                  onToast={(msg, tone) => showToast(msg, tone || "success")}
                  onNavigate={handleNavigate}
                />
              )}

              {activeTab === "performance" && (
                <PerformanceView
                  profile={profile}
                  accountStatus={accountStatus}
                  completedSessionsCount={completedSessionsCount}
                  totalBookingsCount={bookings.length}
                  cancellationCount={cancellationCount}
                  noShowCount={noShowCount}
                  responseSlaMinutes={responseSlaMinutes}
                  reviewCount={reviewCount}
                  averageRating={averageRating}
                  reports={reports}
                  serviceAssessments={serviceAssessments}
                  fairnessSnapshot={fairnessSnapshot}
                  onNavigate={handleNavigate}
                />
              )}

              {activeTab === "advancement" && (
                <AdvancementView
                  profile={profile}
                  serviceApprovals={serviceApprovals}
                />
              )}

              {activeTab === "support" && (
                <SupportView
                  tickets={supportTickets}
                  onCreateTicket={handleCreateSupportTicket}
                />
              )}

              {activeTab === "settings" && (
                <SettingsView
                  mentorProfile={rawMentorProfile}
                  onToast={(msg, tone) => showToast(msg, tone || "info")}
                />
              )}
            </PageTransition>
          )}
        </main>
      </div>

      {/* Help Modal */}
      <MentorModal
        open={helpModalOpen}
        onClose={() => setHelpModalOpen(false)}
        title="DreamX Mentor Operating Policies"
        subtitle="Key publication, payout non-dilution, and SLA standards"
      >
        <div className="space-y-3 text-xs text-[#171717]">
          <div className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3">
            <strong>4-Pillar Publication Gate:</strong> Public discovery requires
            Approved pedigree, Active standing, at least 1 Qualified & Active service,
            and at least 1 active recurring availability slot.
          </div>
          <div className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3">
            <strong>80/20 Non-Dilution Settlement:</strong> Mentors receive 80% of the
            approved list price (for example, {formatINR(149900)} &rarr;{" "}
            {formatINR(119920)} net). Candidate Pro/Elite/Bundle discounts are absorbed
            strictly by DreamX.
          </div>
          <div className="rounded-lg border border-[#e7e7eb] bg-[#fafafc] p-3">
            <strong>48-Hour Deliverable SLA:</strong> Structured session reports must
            be finalized within 48 hours of session end to release escrow to Eligible for
            Payout.
          </div>
        </div>
      </MentorModal>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-lg text-xs font-medium text-[#0F172A]"
          >
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                toast.tone === "danger"
                  ? "text-rose-600"
                  : toast.tone === "warning"
                  ? "text-amber-600"
                  : "text-emerald-600"
              }`}
            />
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="tactile text-zinc-400 hover:text-[#0F172A] ml-1 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function MentorConsolePage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#fafafc] flex flex-col items-center justify-center p-4">
          <div className="w-8 h-8 border-3 border-[#5145cd] border-t-transparent rounded-full animate-spin mb-3" />
          <span className="text-xs font-semibold text-[#66666f] font-mono">
            Loading Mentor Delivery Console...
          </span>
        </div>
      }
    >
      <MentorConsoleContent />
    </React.Suspense>
  );
}
