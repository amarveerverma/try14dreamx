import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import type { Json } from "@/lib/supabase/types";

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    if (auth.profile.role === "mentor") {
      return NextResponse.json(
        { error: "Mentor accounts cannot submit student onboarding." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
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
      githubUrl?: string | null;
    };

    const fullName = (body.fullName || auth.profile.full_name || "").trim();
    if (!fullName) {
      return NextResponse.json(
        { error: "Full name is required to complete onboarding." },
        { status: 400 }
      );
    }

    const segment =
      body.careerStage === "student" ||
      body.careerStage === "fresh_graduate" ||
      body.careerStage === "early_career" ||
      body.careerStage === "career_switcher"
        ? body.careerStage
        : "early_career";

    const targetRole = (body.targetRole || body.targetDomain || "Software Engineer").trim();
    const targetDomain = (body.targetDomain || targetRole).trim();
    const targetTier = (body.targetCompanyTier || "Product Companies").trim();

    const { data, error } = await auth.supabase.rpc(
      "submit_student_profile_onboarding",
      {
        p_user_id: auth.user.id,
        p_segment: segment,
        p_target_role: targetRole,
        p_target_company_tier: targetTier,
        p_target_ctc:
          body.targetCtcLakhs !== null && body.targetCtcLakhs !== undefined
            ? Number(body.targetCtcLakhs) || undefined
            : undefined,
        p_linkedin_url: body.linkedinUrl?.trim() || undefined,
        p_github_url: (body.githubUrl || body.portfolioUrl)?.trim() || undefined,
        p_overall_score: undefined,
        p_dimension_scores: undefined,
        p_full_name: fullName,
        p_phone: body.phone?.trim() || undefined,
        p_location: body.location?.trim() || undefined,
        p_education: (body.education || {}) as Json,
        p_career_goals: Array.isArray(body.careerGoals) ? body.careerGoals : [],
        p_target_domain: targetDomain,
        p_skills: Array.isArray(body.skills) ? body.skills : [],
        p_interests: Array.isArray(body.interests) ? body.interests : [],
        p_resume_url: body.resumeUrl?.trim() || undefined,
        p_resume_file_name: body.resumeFileName?.trim() || undefined,
        p_portfolio_url: body.portfolioUrl?.trim() || undefined,
        p_college_or_company: body.collegeOrCompany?.trim() || undefined,
        p_primary_challenge: body.primaryChallenge?.trim() || undefined,
      }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      result: data,
      redirectTo: "/dashboard",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to complete student onboarding.",
      },
      { status: 500 }
    );
  }
}
