import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/service-role";
import { BADGE_CATALOG } from "@/config/referrals";
import type { ServiceCode } from "@/lib/supabase/types";
import {
  MentorProfileView,
  type HydratedMentorProfile,
  type PublicServiceItem,
} from "./MentorProfileView";
import { computePublicSlotDays } from "@/lib/mentors/directory-client";
import { Lock, ArrowLeft, AlertTriangle } from "lucide-react";

interface RpcMentorPayload {
  access_status?: "not_found" | "forbidden" | "published" | "owner_preview";
  reason?: string;
  mentor?: {
    id: string;
    slug?: string | null;
    name: string;
    avatarUrl?: string | null;
    employer: string;
    jobTitle: string;
    headline?: string | null;
    bio?: string | null;
    location?: string | null;
    languages?: string[];
    linkedinUrl?: string | null;
    portfolioUrl?: string | null;
    experienceYears: number;
    domains?: string[];
    skills?: string[];
    specialization?: string | null;
    verificationStatus: string;
    accountStatus: string;
    isAdvanced: boolean;
    slaComplianceRate: number;
    completedSessionsCount: number;
    rating: number;
    reviewsCount: number;
    isPublished: boolean;
    isPreviewOnly: boolean;
    hasVerifiedPedigree: boolean;
    hasActiveStanding: boolean;
    hasActiveService: boolean;
    hasActiveSlots: boolean;
    mentorPublishedToggle: boolean;
    isAcceptingDirectBookings: boolean;
    services?: Array<{
      code: string;
      customServiceId?: string;
      title: string;
      durationMinutes: number;
      pricePaise: number;
      isCustomPriced: boolean;
      deliverable: string;
    }>;
    slots?: Array<{
      id: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
    }>;
    exceptions?: Array<{
      exceptionDate: string;
      exceptionType: string;
    }>;
    busyWindows?: Array<{
      sessionStart: string;
      sessionEnd: string;
    }>;
    workExperiences?: Array<{
      company: string;
      role: string;
      startYear: number | null;
      endYear: number | null;
      isCurrent: boolean;
    }>;
    education?: Array<{
      institution: string;
      degree: string;
      field: string;
      graduationYear: number | null;
    }>;
    reviews?: Array<{
      id: string;
      rating: number;
      comment: string | null;
      createdAt: string;
    }>;
  };
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ref?: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const sp = await searchParams;
  const identifier = decodeURIComponent(id || "").trim();
  const refCode = sp?.ref ? String(sp.ref).trim().toUpperCase() : null;

  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("get_public_mentor_profile", {
      p_identifier: identifier,
    });
    const payload = (data || {}) as RpcMentorPayload;
    const mentor = payload.mentor;
    if (!mentor) {
      return { title: "Mentor Profile | DreamX" };
    }
    const title = `${mentor.name} — ${mentor.jobTitle} @ ${mentor.employer} | DreamX`;
    const description =
      mentor.headline ||
      `Book 1:1 sessions with ${mentor.name} (${mentor.experienceYears}+ YoE) backed by Razorpay Nodal Escrow & 48h structured deliverables.`;

    const images = refCode
      ? [
          {
            url: `/api/referrals/poster/${encodeURIComponent(refCode)}?format=square`,
            width: 1080,
            height: 1080,
            alt: `${mentor.name} on DreamX`,
          },
        ]
      : undefined;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "profile",
        ...(images ? { images } : {}),
      },
      twitter: {
        card: refCode ? "summary_large_image" : "summary",
        title,
        description,
        ...(refCode
          ? { images: [`/api/referrals/poster/${encodeURIComponent(refCode)}?format=square`] }
          : {}),
      },
    };
  } catch {
    return { title: "Mentor Profile | DreamX" };
  }
}

export default function MentorDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ref?: string }>;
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
      <MentorDetailContent params={params} searchParams={searchParams} />
    </React.Suspense>
  );
}

async function MentorDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const referralCode = sp?.ref ? String(sp.ref).trim().toUpperCase() : null;
  const identifier = decodeURIComponent(id || "").trim();
  if (!identifier) {
    notFound();
  }

  const supabase = await createClient();
  const { data: rawRpc, error: rpcErr } = await supabase.rpc(
    "get_public_mentor_profile",
    { p_identifier: identifier }
  );

  if (rpcErr) {
    return (
      <div className="min-h-screen bg-[#fafafc] pt-28 pb-20 px-4">
        <div className="max-w-xl mx-auto bg-white border border-rose-200 rounded-3xl p-8 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="text-xl font-extrabold text-[#171717]">
            500 • Temporary Error Loading Mentor Profile
          </h1>
          <p className="text-xs text-[#66666f]">
            {rpcErr.message || "A database error occurred while resolving this mentor profile."}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/mentors"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#5145cd] text-white text-xs font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Mentors
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const payload = (rawRpc || {}) as RpcMentorPayload;

  if (payload.access_status === "not_found" || (!payload.mentor && payload.access_status !== "forbidden")) {
    notFound();
  }

  if (payload.access_status === "forbidden" || !payload.mentor) {
    return (
      <div className="min-h-screen bg-[#fafafc] pt-28 pb-20 px-4">
        <div className="max-w-xl mx-auto bg-white border border-amber-200 rounded-3xl p-8 text-center space-y-4 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full bg-amber-50 text-amber-800 font-mono text-[11px] font-bold">
            HTTP 403 • Access Restricted
          </span>
          <h1 className="text-2xl font-extrabold text-[#171717]">
            Mentor Profile Not Publicly Available
          </h1>
          <p className="text-xs text-[#66666f] leading-relaxed max-w-md mx-auto">
            {payload.reason ||
              "This mentor profile exists but is not yet published for public booking. Only the profile owner or DreamX administrators may preview unpublished profiles."}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/mentors"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#5145cd] text-white text-xs font-bold hover:bg-[#4336be]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Browse Live Mentors
            </Link>
            <Link
              href="/mentor/login"
              className="px-4 py-2.5 rounded-xl border border-[#e7e7eb] text-xs font-bold text-[#171717] hover:bg-zinc-50"
            >
              Sign In as Mentor Owner
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const m = payload.mentor;
  const missingGates: string[] = [];
  if (!m.hasVerifiedPedigree) missingGates.push("Pedigree Verification Approval");
  if (!m.hasActiveStanding) missingGates.push("Active Standing");
  if (!m.hasActiveService) missingGates.push("Qualified & Active Service");
  if (!m.hasActiveSlots) missingGates.push("Active Availability Slot");
  if (!m.mentorPublishedToggle) missingGates.push("Profile Published Toggle (enable in Mentor Profile)");

  const services: PublicServiceItem[] = (m.services || []).map((s) => ({
    code: s.code as ServiceCode,
    customServiceId: s.customServiceId,
    title: s.title,
    durationMinutes: Number(s.durationMinutes || 45),
    pricePaise: Number(s.pricePaise || 49900),
    isCustomPriced: Boolean(s.isCustomPriced),
    deliverable: s.deliverable || "",
  }));

  // Compute deterministic upcoming 7 days in pure Asia/Kolkata (+05:30) calendar math
  const upcomingDays = computePublicSlotDays({
    slots: m.slots || [],
    exceptions: m.exceptions || [],
    busyWindows: m.busyWindows || [],
    daysAhead: 7,
  });

  const hydrated: HydratedMentorProfile = {
    id: m.id,
    slug: m.slug || undefined,
    name: m.name,
    avatarUrl: m.avatarUrl || null,
    employer: m.employer,
    jobTitle: m.jobTitle,
    headline: m.headline || null,
    bio: m.bio || null,
    location: m.location || null,
    languages: m.languages || ["English"],
    linkedinUrl: m.linkedinUrl || null,
    portfolioUrl: m.portfolioUrl || null,
    experienceYears: Number(m.experienceYears || 5),
    domains: m.domains || [],
    skills: m.skills || [],
    specialization: m.specialization || null,
    verificationStatus: m.verificationStatus,
    isAdvanced: Boolean(m.isAdvanced),
    slaComplianceRate: Number(m.slaComplianceRate || 100),
    completedSessionsCount: Number(m.completedSessionsCount || 0),
    rating: Number(m.rating || 0),
    reviewsCount: Number(m.reviewsCount || 0),
    isPublished: Boolean(m.isPublished),
    isPreviewOnly: Boolean(m.isPreviewOnly),
    missingGates,
    services,
    upcomingDays,
    workExperiences: m.workExperiences || [],
    education: m.education || [],
    reviews: m.reviews || [],
  };

  // Load earned milestone badges for public trust showcase
  let unlockedBadges: Array<{ code: string; title: string; perkLabel: string; accentHex?: string }> = [];
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const adminDb = createAdminClient();
      const { data: unlocks } = await adminDb
        .from("user_achievement_unlocks" as never)
        .select("badge_code")
        .eq("user_id", m.id);
      const unlockSet = new Set(
        ((unlocks || []) as Array<{ badge_code: string }>).map((u) => u.badge_code)
      );
      unlockedBadges = BADGE_CATALOG.filter((b) => b.role === "mentor" && unlockSet.has(b.code)).map(
        (b) => ({
          code: b.code,
          title: b.title,
          perkLabel: b.perkLabel,
          accentHex: b.accentHex,
        })
      );
    } catch {
      // Non-blocking badge hydration
    }
  }

  return (
    <MentorProfileView
      mentor={hydrated}
      referralCode={referralCode}
      unlockedBadges={unlockedBadges}
    />
  );
}
