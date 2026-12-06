import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import type { Database, Json } from "@/lib/supabase/types";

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
    const [profileRes, spRes, privacyRes] = await Promise.all([
      auth.supabase.from("profiles").select("*").eq("id", uid).single(),
      auth.supabase.from("student_profiles").select("*").eq("id", uid).maybeSingle(),
      auth.supabase
        .from("privacy_purge_requests")
        .select("id, request_type, status, created_at, notes")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    if (profileRes.error || !profileRes.data) {
      return NextResponse.json(
        { error: profileRes.error?.message || "Student profile not found." },
        { status: 404 }
      );
    }

    let signedResumeUrl: string | null = null;
    if (spRes.data?.resume_url) {
      if (
        spRes.data.resume_url.startsWith("http://") ||
        spRes.data.resume_url.startsWith("https://")
      ) {
        signedResumeUrl = spRes.data.resume_url;
      } else {
        const cleanPath = spRes.data.resume_url.replace(/^storage:\/\/resumes\//, "");
        const bucket = process.env.SUPABASE_STORAGE_BUCKET_RESUMES || "resumes";
        const { data: signed } = await auth.supabase.storage
          .from(bucket)
          .createSignedUrl(cleanPath, 300);
        signedResumeUrl = signed?.signedUrl || null;
      }
    }

    return NextResponse.json({
      success: true,
      profile: profileRes.data,
      studentProfile: spRes.data ?? null,
      signedResumeUrl,
      privacyRequests: privacyRes.data ?? [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load student profile." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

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
      linkedinUrl?: string | null;
      portfolioUrl?: string | null;
      portfolioNotApplicable?: boolean;
      notificationPreferences?: Record<string, boolean>;
      privacySettings?: Record<string, unknown>;
    };

    const uid = auth.user.id;
    const nowIso = new Date().toISOString();

    const profileUpdates: Database["public"]["Tables"]["profiles"]["Update"] = {
      updated_at: nowIso,
    };

    if (typeof body.fullName === "string" && body.fullName.trim()) {
      profileUpdates.full_name = body.fullName.trim();
    }
    if (body.phone !== undefined) {
      profileUpdates.phone = body.phone.trim() || null;
    }
    if (body.careerStage !== undefined) {
      profileUpdates.segment = normalizeSegment(body.careerStage);
    }
    if (body.targetRole !== undefined) {
      profileUpdates.target_role = body.targetRole.trim() || null;
    }
    if (body.targetCompanyTier !== undefined) {
      profileUpdates.target_company_tier = body.targetCompanyTier.trim() || null;
    }
    if (body.linkedinUrl !== undefined) {
      profileUpdates.linkedin_url = body.linkedinUrl?.trim() || null;
    }
    if (body.portfolioUrl !== undefined) {
      profileUpdates.github_url = body.portfolioNotApplicable
        ? null
        : body.portfolioUrl?.trim() || null;
    }

    const spUpdates: Database["public"]["Tables"]["student_profiles"]["Insert"] = {
      id: uid,
      updated_at: nowIso,
    };

    if (body.careerStage !== undefined) {
      spUpdates.career_stage = normalizeSegment(body.careerStage);
    }
    if (body.location !== undefined) spUpdates.location = body.location.trim() || null;
    if (body.collegeOrCompany !== undefined) {
      spUpdates.college_or_company = body.collegeOrCompany.trim() || null;
    }
    if (body.education !== undefined) spUpdates.education = body.education as NonNullable<Json>;
    if (Array.isArray(body.careerGoals)) spUpdates.career_goals = body.careerGoals;
    if (body.primaryChallenge !== undefined) {
      spUpdates.primary_challenge = body.primaryChallenge.trim() || null;
    }
    if (body.targetRole !== undefined) spUpdates.target_role = body.targetRole.trim() || null;
    if (body.targetDomain !== undefined) {
      spUpdates.target_domain = body.targetDomain.trim() || null;
    }
    if (body.targetCompanyTier !== undefined) {
      spUpdates.target_company_tier = body.targetCompanyTier.trim() || null;
    }
    if (body.targetCtcLakhs !== undefined) {
      spUpdates.target_ctc_lakhs =
        body.targetCtcLakhs !== null && Number.isFinite(Number(body.targetCtcLakhs))
          ? Number(body.targetCtcLakhs)
          : null;
    }
    if (Array.isArray(body.skills)) spUpdates.skills = body.skills;
    if (Array.isArray(body.interests)) spUpdates.interests = body.interests;
    if (body.linkedinUrl !== undefined) {
      spUpdates.linkedin_url = body.linkedinUrl?.trim() || null;
    }
    if (body.portfolioUrl !== undefined) {
      spUpdates.portfolio_url = body.portfolioNotApplicable
        ? null
        : body.portfolioUrl?.trim() || null;
      spUpdates.github_url = spUpdates.portfolio_url;
    }
    if (body.portfolioNotApplicable !== undefined) {
      spUpdates.portfolio_not_applicable = Boolean(body.portfolioNotApplicable);
    }
    if (body.notificationPreferences !== undefined) {
      spUpdates.notification_preferences = body.notificationPreferences as NonNullable<Json>;
    }
    if (body.privacySettings !== undefined) {
      spUpdates.privacy_settings = body.privacySettings as NonNullable<Json>;
    }

    const [pRes, spRes] = await Promise.all([
      auth.supabase.from("profiles").update(profileUpdates).eq("id", uid).select("*").single(),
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
      profile: pRes.data,
      studentProfile: spRes.data,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save profile changes." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as {
      requestType?: string;
      notes?: string;
    };

    const reqType = (body.requestType || "").trim();
    if (!reqType) {
      return NextResponse.json(
        { error: "requestType is required for a privacy request." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.supabase
      .from("privacy_purge_requests")
      .insert({
        user_id: auth.user.id,
        requested_by: auth.user.id,
        request_type: reqType,
        status: "pending",
        notes: body.notes?.trim() || "Submitted from Student Profile & Privacy settings",
      })
      .select("id, request_type, status, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, request: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to log privacy request." },
      { status: 500 }
    );
  }
}
