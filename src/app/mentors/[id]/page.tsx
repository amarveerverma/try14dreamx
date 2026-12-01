import * as React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CANONICAL_SERVICES } from "@/config/services";
import type { ServiceCode } from "@/lib/supabase/types";
import {
  MentorProfileView,
  type HydratedMentorProfile,
  type PublicServiceItem,
  type PublicSlotDay,
} from "./MentorProfileView";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function MentorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#fafafc] flex flex-col items-center justify-center p-4">
          <div className="w-8 h-8 border-2 border-[#5145cd] border-t-transparent rounded-full animate-spin mb-3" />
          <span className="text-xs font-medium text-[#66666f]">
            Loading mentor profile...
          </span>
        </div>
      }
    >
      <MentorDetailContent params={params} />
    </React.Suspense>
  );
}

async function MentorDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const supabase = await createClient();

  const [
    {
      data: { user: viewer },
    },
    { data: profile },
    { data: mp },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("profiles")
      .select("id, full_name, avatar_url, role, account_status")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("mentor_profiles").select("*").eq("id", id).maybeSingle(),
  ]);

  if (!profile || !mp) {
    notFound();
  }

  let viewerRole: string | null = null;
  if (viewer) {
    const { data: vp } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", viewer.id)
      .maybeSingle();
    viewerRole = vp?.role || null;
  }

  const isOwnerOrAdmin = viewer?.id === id || viewerRole === "admin";

  const [
    { data: approvals },
    { data: customPricing },
    { data: customServices },
    { data: slots },
    { data: exceptions },
    { data: workExperiences },
    { data: education },
    { data: feedbackRows },
    { count: completedCount },
  ] = await Promise.all([
    supabase
      .from("mentor_service_approvals")
      .select("*")
      .eq("mentor_id", id)
      .eq("status", "approved"),
    supabase
      .from("mentor_custom_pricing")
      .select("service_code, custom_price_paise")
      .eq("mentor_id", id)
      .eq("is_active", true),
    supabase
      .from("mentor_custom_services")
      .select("*")
      .eq("mentor_id", id)
      .eq("is_active", true),
    supabase
      .from("mentor_availability_slots")
      .select("*")
      .eq("mentor_id", id)
      .eq("is_active", true)
      .order("day_of_week", { ascending: true }),
    supabase
      .from("mentor_availability_exceptions")
      .select("*")
      .eq("mentor_id", id)
      .gte("exception_date", new Date().toISOString().slice(0, 10)),
    supabase
      .from("mentor_work_experiences")
      .select("*")
      .eq("mentor_id", id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("mentor_education")
      .select("*")
      .eq("mentor_id", id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("session_feedback")
      .select("id, rating, feedback_text, created_at")
      .eq("mentor_id", id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("mentor_id", id)
      .eq("status", "completed"),
  ]);

  const activeBookableApprovals = (approvals || []).filter(
    (a) => a.active_for_bookings && a.direct_booking_enabled
  );

  const hasVerifiedPedigree = mp.verification_status === "approved";
  const hasActiveStanding =
    mp.account_status === "active" && profile.account_status === "active";
  const hasActiveService = activeBookableApprovals.length > 0;
  const hasActiveSlots = (slots || []).length > 0;
  const isFullyPublished =
    hasVerifiedPedigree &&
    hasActiveStanding &&
    hasActiveService &&
    hasActiveSlots &&
    mp.is_accepting_direct_bookings;

  if (!isFullyPublished && !isOwnerOrAdmin) {
    notFound();
  }

  const customPriceMap = new Map(
    (customPricing || []).map((c) => [c.service_code, c.custom_price_paise])
  );

  const servicesToDisplay: PublicServiceItem[] = (
    isFullyPublished ? activeBookableApprovals : approvals || []
  ).map((a) => {
    const code = a.service_code as ServiceCode;
    const def = CANONICAL_SERVICES[code];
    const customPaise = customPriceMap.get(code);
    return {
      code,
      title: def?.mvpDisplayTitle || code,
      durationMinutes: def?.durationMinutes || 45,
      pricePaise: customPaise ?? def?.listPricePaise ?? 99900,
      isCustomPriced: Boolean(customPaise),
      deliverable: def?.deliverable || "Structured 48h Deliverable Report",
      isActiveForBookings: Boolean(a.active_for_bookings),
    };
  });

  // Also include Level-2 approved custom services
  for (const cs of customServices || []) {
    servicesToDisplay.push({
      code: "S09", // booking engine base reference while preserving custom display & price
      customServiceId: cs.id,
      title: cs.title,
      durationMinutes: cs.duration_minutes,
      pricePaise: cs.price_paise,
      isCustomPriced: true,
      deliverable: cs.deliverable_spec,
      isActiveForBookings: Boolean(cs.is_active),
    });
  }

  // Generate next 7 IST dates matching active weekly slots and omitting blocked dates
  const blockedDates = new Set(
    (exceptions || [])
      .filter((ex) => ex.exception_type === "blocked")
      .map((ex) => ex.exception_date)
  );

  const upcomingDays: PublicSlotDay[] = [];
  const now = new Date();
  for (let offset = 1; offset <= 7; offset++) {
    const dt = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    const istDateStr = dt.toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    });
    if (blockedDates.has(istDateStr)) continue;

    const istDow = new Date(
      dt.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
    ).getDay();
    const daySlots = (slots || []).filter((s) => s.day_of_week === istDow);
    if (daySlots.length === 0) continue;

    upcomingDays.push({
      dateIso: istDateStr,
      label: dt.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kolkata",
      }),
      slots: daySlots.map((s) => ({
        id: s.id,
        startTime: s.start_time.slice(0, 5),
        endTime: s.end_time.slice(0, 5),
      })),
    });
  }

  const missingGates: string[] = [];
  if (!hasVerifiedPedigree) missingGates.push("Employer Pedigree Verification");
  if (!hasActiveStanding) missingGates.push("Active Account Standing");
  if (!hasActiveService) missingGates.push("AI Service Qualification & Active Service");
  if (!hasActiveSlots) missingGates.push("Active Weekly Availability Slot");

  const hydrated: HydratedMentorProfile = {
    id,
    name: profile.full_name || "DreamX Mentor",
    avatarUrl: profile.avatar_url || null,
    employer: mp.verified_company || mp.current_employer,
    jobTitle: mp.job_title,
    headline: mp.headline,
    bio: mp.bio,
    linkedinUrl: mp.linkedin_url,
    experienceYears: mp.years_of_experience,
    domains: mp.domains || [],
    verificationStatus: mp.verification_status,
    accountStatus: mp.account_status,
    isAdvanced:
      mp.advancement_status === "approved" ||
      mp.advancement_status === "partially_approved",
    slaComplianceRate: Number(mp.sla_compliance_rate || 100),
    completedSessionsCount:
      completedCount ?? Number(mp.completed_sessions_count || 0),
    rating: Number(mp.rating || 0),
    reviewsCount: Number(mp.reviews_count || 0),
    isPublished: isFullyPublished,
    isPreviewOnly: !isFullyPublished,
    missingGates,
    services: servicesToDisplay,
    upcomingDays,
    workExperiences: (workExperiences || []).map((w) => ({
      company: w.company_name,
      role: w.role_title,
      startYear: w.start_year,
      endYear: w.end_year,
      isCurrent: w.is_current,
    })),
    education: (education || []).map((e) => ({
      institution: e.institution_name,
      degree: e.degree,
      field: e.field_of_study,
      graduationYear: e.graduation_year,
    })),
    reviews: (feedbackRows || []).map((f) => ({
      id: f.id,
      rating: f.rating,
      comment: f.feedback_text,
      createdAt: f.created_at,
    })),
  };

  return <MentorProfileView mentor={hydrated} />;
}
