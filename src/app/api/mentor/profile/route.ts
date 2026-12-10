import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import type { Database, Json } from "@/lib/supabase/types";

interface WorkInput {
  company: string;
  role: string;
  startYear: number | null;
  endYear: number | null;
  isCurrent: boolean;
}

interface EduInput {
  institution: string;
  degree: string;
  field: string;
  graduationYear: number | null;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const uid = auth.user.id;
    const [profileRes, mpRes, workRes, eduRes, servicesRes, slotsRes, fairnessRes] = await Promise.all([
      auth.supabase
        .from("profiles")
        .select("id, full_name, email, phone, avatar_url, linkedin_url, account_status, onboarding_completed")
        .eq("id", uid)
        .single(),
      auth.supabase.from("mentor_profiles").select("*").eq("id", uid).maybeSingle(),
      auth.supabase
        .from("mentor_work_experiences")
        .select("*")
        .eq("mentor_id", uid)
        .order("sort_order", { ascending: true }),
      auth.supabase
        .from("mentor_education")
        .select("*")
        .eq("mentor_id", uid)
        .order("sort_order", { ascending: true }),
      auth.supabase
        .from("mentor_service_approvals")
        .select("service_code, status, active_for_bookings, direct_booking_enabled, smart_match_enabled")
        .eq("mentor_id", uid),
      auth.supabase
        .from("mentor_availability_slots")
        .select("id, day_of_week, is_active")
        .eq("mentor_id", uid)
        .eq("is_active", true),
      auth.supabase.rpc("compute_mentor_fairness_snapshot" as never, { p_mentor_id: uid } as never),
    ]);

    if (profileRes.error || !profileRes.data) {
      return NextResponse.json(
        { error: profileRes.error?.message || "Mentor base profile not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      profile: profileRes.data,
      mentorProfile: mpRes.data ?? null,
      workExperiences: workRes.data ?? [],
      education: eduRes.data ?? [],
      serviceApprovals: servicesRes.data ?? [],
      activeSlotsCount: (slotsRes.data ?? []).length,
      fairnessSnapshot: fairnessRes.error ? null : (fairnessRes.data ?? null),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load mentor profile." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as {
      fullName?: string;
      phone?: string;
      headline?: string;
      bio?: string;
      location?: string;
      languages?: string[];
      linkedinUrl?: string;
      portfolioUrl?: string;
      domains?: string[];
      skills?: string[];
      specialization?: string;
      targetAudience?: string[];
      careerGoals?: string[];
      expertiseSummary?: string;
      slug?: string;
      currentEmployer?: string;
      jobTitle?: string;
      yearsOfExperience?: number;
      workEmail?: string;
      payoutMethod?: string;
      upiId?: string;
      bankAccountNumber?: string;
      bankIfsc?: string;
      notificationPreferences?: Record<string, boolean>;
      isPublished?: boolean;
      isAcceptingDirectBookings?: boolean;
      isAcceptingSmartMatch?: boolean;
      workExperiences?: WorkInput[];
      education?: EduInput[];
    };

    const uid = auth.user.id;

    const { data: rpcData, error: rpcErr } = await auth.supabase.rpc(
      "update_mentor_profile_dossier" as keyof Database["public"]["Functions"] as never,
      {
        p_user_id: uid,
        p_full_name: body.fullName ?? null,
        p_phone: body.phone ?? null,
        p_headline: body.headline ?? null,
        p_bio: body.bio ?? null,
        p_location: body.location ?? null,
        p_languages: Array.isArray(body.languages) ? body.languages : null,
        p_linkedin_url: body.linkedinUrl ?? null,
        p_portfolio_url: body.portfolioUrl ?? null,
        p_domains: Array.isArray(body.domains) ? body.domains : null,
        p_skills: Array.isArray(body.skills) ? body.skills : null,
        p_specialization: body.specialization ?? null,
        p_target_audience: Array.isArray(body.targetAudience) ? body.targetAudience : null,
        p_career_goals: Array.isArray(body.careerGoals) ? body.careerGoals : null,
        p_expertise_summary: body.expertiseSummary ?? null,
        p_slug: body.slug ?? null,
        p_current_employer: body.currentEmployer ?? null,
        p_job_title: body.jobTitle ?? null,
        p_years_of_experience:
          typeof body.yearsOfExperience === "number" ? body.yearsOfExperience : null,
        p_work_email: body.workEmail ?? null,
        p_payout_method: body.payoutMethod ?? null,
        p_upi_id: body.upiId ?? null,
        p_bank_account_number: body.bankAccountNumber ?? null,
        p_bank_ifsc: body.bankIfsc ?? null,
        p_notification_preferences: (body.notificationPreferences ?? null) as Json | null,
        p_is_published: typeof body.isPublished === "boolean" ? body.isPublished : null,
        p_is_accepting_direct_bookings:
          typeof body.isAcceptingDirectBookings === "boolean"
            ? body.isAcceptingDirectBookings
            : null,
        p_is_accepting_smart_match:
          typeof body.isAcceptingSmartMatch === "boolean"
            ? body.isAcceptingSmartMatch
            : null,
      } as never
    );

    if (rpcErr) {
      return NextResponse.json({ error: rpcErr.message }, { status: 400 });
    }

    // Update work experiences if supplied
    if (Array.isArray(body.workExperiences)) {
      const cleanedWork = body.workExperiences
        .filter((w) => w.company?.trim() && w.role?.trim())
        .map((w, idx) => ({
          mentor_id: uid,
          company_name: w.company.trim(),
          role_title: w.role.trim(),
          start_year: w.startYear ?? 2020,
          end_year: w.isCurrent ? null : w.endYear ?? null,
          is_current: Boolean(w.isCurrent),
          sort_order: idx,
        }));
      await auth.supabase.from("mentor_work_experiences").delete().eq("mentor_id", uid);
      if (cleanedWork.length > 0) {
        const { error: wErr } = await auth.supabase
          .from("mentor_work_experiences")
          .insert(cleanedWork);
        if (wErr) {
          return NextResponse.json({ error: wErr.message }, { status: 400 });
        }
      }
    }

    // Update education entries if supplied
    if (Array.isArray(body.education)) {
      const cleanedEdu = body.education
        .filter((e) => e.institution?.trim() && e.degree?.trim())
        .map((e, idx) => ({
          mentor_id: uid,
          institution_name: e.institution.trim(),
          degree: e.degree.trim(),
          field_of_study: e.field?.trim() || "Engineering / Computer Science",
          graduation_year: e.graduationYear ?? null,
          sort_order: idx,
        }));
      await auth.supabase.from("mentor_education").delete().eq("mentor_id", uid);
      if (cleanedEdu.length > 0) {
        const { error: eErr } = await auth.supabase
          .from("mentor_education")
          .insert(cleanedEdu);
        if (eErr) {
          return NextResponse.json({ error: eErr.message }, { status: 400 });
        }
      }
    }

    return NextResponse.json({
      success: true,
      result: rpcData,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save mentor profile." },
      { status: 500 }
    );
  }
}
