import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import type { Database } from "@/lib/supabase/types";

type CandidateSegment = Database["public"]["Enums"]["candidate_segment"];

function normalizeSegment(stage: string | undefined): CandidateSegment {
  if (
    stage === "student" ||
    stage === "fresh_graduate" ||
    stage === "early_career" ||
    stage === "career_switcher"
  ) {
    return stage;
  }
  return "early_career";
}

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const uid = auth.user.id;
    const [profileRes, spRes] = await Promise.all([
      auth.supabase.from("profiles").select("*").eq("id", uid).single(),
      auth.supabase.from("student_profiles").select("*").eq("id", uid).maybeSingle(),
    ]);

    if (profileRes.error || !profileRes.data) {
      return NextResponse.json(
        { error: profileRes.error?.message || "Student profile not found." },
        { status: 404 }
      );
    }

    let studentProfile = spRes.data;
    if (!studentProfile) {
      const inserted = await auth.supabase
        .from("student_profiles")
        .upsert(
          {
            id: uid,
            career_stage: profileRes.data.segment || "early_career",
            target_role: profileRes.data.target_role || null,
            target_company_tier: profileRes.data.target_company_tier || null,
            linkedin_url: profileRes.data.linkedin_url || null,
            github_url: profileRes.data.github_url || null,
          },
          { onConflict: "id" }
        )
        .select("*")
        .single();
      studentProfile = inserted.data ?? null;
    }

    return NextResponse.json({
      success: true,
      profile: profileRes.data,
      studentProfile,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load onboarding draft." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    if (auth.profile.role === "mentor") {
      return NextResponse.json(
        { error: "Mentor accounts use /api/mentor/onboarding/draft." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      step?: number;
      completedSteps?: number[];
      fullName?: string;
      phone?: string;
      location?: string;
      collegeOrCompany?: string;
      education?: Record<string, unknown>;
      careerStage?: string;
      careerGoals?: string[];
      primaryChallenge?: string;
      targetRole?: string;
      targetDomain?: string;
      targetCompanyTier?: string;
      targetCtcLakhs?: number | null;
      skills?: string[];
      interests?: string[];
      resumeUrl?: string | null;
      resumeFileName?: string | null;
      linkedinUrl?: string | null;
      portfolioUrl?: string | null;
      portfolioNotApplicable?: boolean;
      githubUrl?: string | null;
      draftData?: Record<string, unknown>;
    };

    const uid = auth.user.id;
    const nowIso = new Date().toISOString();
    const segment = normalizeSegment(body.careerStage);

    const profileUpdates: Database["public"]["Tables"]["profiles"]["Update"] = {
      updated_at: nowIso,
    };
    if (typeof body.fullName === "string" && body.fullName.trim()) {
      profileUpdates.full_name = body.fullName.trim();
    }
    if (typeof body.phone === "string") {
      profileUpdates.phone = body.phone.trim() || null;
    }
    if (typeof body.careerStage === "string" && body.careerStage.trim()) {
      profileUpdates.segment = segment;
    }
    if (typeof body.targetRole === "string") {
      profileUpdates.target_role = body.targetRole.trim() || null;
    }
    if (typeof body.targetCompanyTier === "string") {
      profileUpdates.target_company_tier = body.targetCompanyTier.trim() || null;
    }
    if (typeof body.linkedinUrl === "string") {
      profileUpdates.linkedin_url = body.linkedinUrl.trim() || null;
    }
    if (typeof body.githubUrl === "string" || typeof body.portfolioUrl === "string") {
      profileUpdates.github_url =
        (body.githubUrl ?? body.portfolioUrl)?.trim() || null;
    }

    const spUpdates: Database["public"]["Tables"]["student_profiles"]["Insert"] = {
      id: uid,
      updated_at: nowIso,
    };

    if (typeof body.step === "number") {
      spUpdates.onboarding_step = Math.min(Math.max(Math.round(body.step), 1), 10);
    }
    if (Array.isArray(body.completedSteps)) {
      spUpdates.completed_steps = body.completedSteps;
    }
    if (body.careerStage !== undefined) spUpdates.career_stage = segment;
    if (body.location !== undefined) spUpdates.location = body.location?.trim() || null;
    if (body.collegeOrCompany !== undefined) {
      spUpdates.college_or_company = body.collegeOrCompany?.trim() || null;
    }
    if (body.education !== undefined) spUpdates.education = body.education as Database["public"]["Tables"]["student_profiles"]["Insert"]["education"];
    if (Array.isArray(body.careerGoals)) spUpdates.career_goals = body.careerGoals;
    if (body.primaryChallenge !== undefined) {
      spUpdates.primary_challenge = body.primaryChallenge?.trim() || null;
    }
    if (body.targetRole !== undefined) spUpdates.target_role = body.targetRole?.trim() || null;
    if (body.targetDomain !== undefined) {
      spUpdates.target_domain = body.targetDomain?.trim() || null;
    }
    if (body.targetCompanyTier !== undefined) {
      spUpdates.target_company_tier = body.targetCompanyTier?.trim() || null;
    }
    if (body.targetCtcLakhs !== undefined) {
      spUpdates.target_ctc_lakhs =
        body.targetCtcLakhs !== null && Number.isFinite(Number(body.targetCtcLakhs))
          ? Number(body.targetCtcLakhs)
          : null;
    }
    if (Array.isArray(body.skills)) spUpdates.skills = body.skills;
    if (Array.isArray(body.interests)) spUpdates.interests = body.interests;
    if (body.resumeUrl !== undefined) spUpdates.resume_url = body.resumeUrl?.trim() || null;
    if (body.resumeFileName !== undefined) {
      spUpdates.resume_file_name = body.resumeFileName?.trim() || null;
    }
    if (body.linkedinUrl !== undefined) {
      spUpdates.linkedin_url = body.linkedinUrl?.trim() || null;
    }
    if (body.portfolioUrl !== undefined) {
      spUpdates.portfolio_url = body.portfolioUrl?.trim() || null;
    }
    if (body.portfolioNotApplicable !== undefined) {
      spUpdates.portfolio_not_applicable = Boolean(body.portfolioNotApplicable);
    }
    if (body.githubUrl !== undefined) spUpdates.github_url = body.githubUrl?.trim() || null;
    if (body.draftData !== undefined) {
      spUpdates.onboarding_draft = body.draftData as Database["public"]["Tables"]["student_profiles"]["Insert"]["onboarding_draft"];
    }

    const [pRes, spRes] = await Promise.all([
      auth.supabase.from("profiles").update(profileUpdates).eq("id", uid),
      auth.supabase
        .from("student_profiles")
        .upsert(spUpdates, { onConflict: "id" })
        .select("*")
        .single(),
    ]);

    if (pRes.error) {
      return NextResponse.json({ error: pRes.error.message }, { status: 400 });
    }
    if (spRes.error) {
      return NextResponse.json({ error: spRes.error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      studentProfile: spRes.data,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save onboarding draft." },
      { status: 500 }
    );
  }
}
