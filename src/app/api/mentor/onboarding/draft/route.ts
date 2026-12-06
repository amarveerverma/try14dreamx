import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import type { Database, Json } from "@/lib/supabase/types";

function parseYearMonth(val: unknown): { year: number | null; month: number | null } {
  const s = String(val || "").trim();
  const ym = /^(\d{4})-(\d{2})$/.exec(s);
  if (ym) {
    return { year: Number(ym[1]), month: Number(ym[2]) };
  }
  const yOnly = /^(\d{4})$/.exec(s);
  if (yOnly) {
    return { year: Number(yOnly[1]), month: null };
  }
  return { year: null, month: null };
}

function sanitizeAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("https://") && trimmed.length <= 1024) {
    return trimmed;
  }
  if (
    /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
    trimmed.length <= 350_000
  ) {
    return trimmed;
  }
  return undefined;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const uid = auth.user.id;

    const [
      { data: draft },
      { data: workExperiences },
      { data: education },
      { data: documents },
      { data: verificationEvents },
      { data: application },
      { data: approvals },
      { data: assessments },
      { data: appeals },
      { data: availabilitySlots },
      { data: availabilityExceptions },
    ] = await Promise.all([
      auth.supabase
        .from("mentor_onboarding_drafts")
        .select("*")
        .eq("user_id", uid)
        .maybeSingle(),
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
        .from("mentor_verification_documents")
        .select(
          "id, document_category, document_type, original_file_name, mime_type, file_size_bytes, masked_identifier, status, reviewer_notes, reviewed_at, uploaded_at"
        )
        .eq("mentor_id", uid)
        .order("uploaded_at", { ascending: false }),
      auth.supabase
        .from("mentor_verification_events")
        .select(
          "id, actor_role, event_type, previous_status, new_status, notes, created_at"
        )
        .eq("mentor_id", uid)
        .eq("is_internal", false)
        .order("created_at", { ascending: false })
        .limit(20),
      auth.supabase
        .from("mentor_applications")
        .select("*")
        .eq("user_id", uid)
        .maybeSingle(),
      auth.supabase
        .from("mentor_service_approvals")
        .select("*")
        .eq("mentor_id", uid),
      auth.supabase
        .from("mentor_service_assessments")
        .select("*")
        .eq("mentor_id", uid)
        .order("created_at", { ascending: false }),
      auth.supabase
        .from("assessment_appeals")
        .select("*")
        .eq("mentor_id", uid)
        .order("created_at", { ascending: false }),
      auth.supabase
        .from("mentor_availability_slots")
        .select("*")
        .eq("mentor_id", uid)
        .order("day_of_week", { ascending: true }),
      auth.supabase
        .from("mentor_availability_exceptions")
        .select("*")
        .eq("mentor_id", uid)
        .order("exception_date", { ascending: true }),
    ]);

    return NextResponse.json({
      success: true,
      profile: auth.profile,
      mentorProfile: auth.mentorProfile,
      application: application ?? null,
      draft: draft ?? null,
      workExperiences: workExperiences ?? [],
      education: education ?? [],
      documents: documents ?? [],
      verificationEvents: verificationEvents ?? [],
      serviceApprovals: approvals ?? [],
      assessments: assessments ?? [],
      appeals: appeals ?? [],
      availabilitySlots: availabilitySlots ?? [],
      availabilityExceptions: availabilityExceptions ?? [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load onboarding state.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const currentStep = Math.min(10, Math.max(1, Number(body?.currentStep) || 1));
    const completedSteps: number[] = Array.isArray(body?.completedSteps)
      ? body.completedSteps
          .map((n: unknown) => Number(n))
          .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 10)
      : [];
    const draftPayload = (body?.draftPayload ?? {}) as Record<string, unknown>;
    const nowIso = new Date().toISOString();

    const { data: savedDraft, error: draftError } = await auth.supabase
      .from("mentor_onboarding_drafts")
      .upsert(
        {
          user_id: auth.user.id,
          current_step: currentStep,
          completed_steps: Array.from(new Set(completedSteps)),
          draft_payload: draftPayload as unknown as NonNullable<Json>,
          last_saved_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: "user_id" }
      )
      .select("current_step, completed_steps, last_saved_at")
      .single();

    if (draftError) {
      return NextResponse.json({ error: draftError.message }, { status: 400 });
    }

    // Sync non-sensitive Step 1 profile fields onto public.profiles cleanly
    const profileUpdates: Database["public"]["Tables"]["profiles"]["Update"] = {
      updated_at: nowIso,
    };
    if (typeof draftPayload.fullName === "string" && draftPayload.fullName.trim()) {
      profileUpdates.full_name = draftPayload.fullName.trim();
    }
    if (typeof draftPayload.phone === "string" && draftPayload.phone.trim()) {
      profileUpdates.phone = draftPayload.phone.trim();
    }
    if (typeof draftPayload.linkedinUrl === "string") {
      profileUpdates.linkedin_url = draftPayload.linkedinUrl.trim();
    }
    const cleanAvatar = sanitizeAvatarUrl(draftPayload.photoUrl);
    if (cleanAvatar) {
      profileUpdates.avatar_url = cleanAvatar;
    } else if (draftPayload.photoUrl === "") {
      profileUpdates.avatar_url = "";
    }
    if (Object.keys(profileUpdates).length > 1) {
      await auth.supabase
        .from("profiles")
        .update(profileUpdates)
        .eq("id", auth.user.id);
    }

    // Persist step index safely if mentor_profiles row exists
    if (auth.mentorProfile) {
      await auth.supabase
        .from("mentor_profiles")
        .update({ onboarding_step: currentStep, updated_at: nowIso })
        .eq("id", auth.user.id);
    }

    // Sync normalized work experiences if provided
    if (Array.isArray(body?.workExperiences)) {
      await auth.supabase
        .from("mentor_work_experiences")
        .delete()
        .eq("mentor_id", auth.user.id);

      const cleanExp = body.workExperiences
        .filter((w: Record<string, unknown>) => w?.company_name && w?.role_title)
        .map((w: Record<string, unknown>, idx: number) => {
          const parsedStart = parseYearMonth(w.start_date);
          const parsedEnd = parseYearMonth(w.end_date);
          const startYear = w.start_year
            ? Number(w.start_year)
            : parsedStart.year;
          const startMonth = w.start_month
            ? Number(w.start_month)
            : parsedStart.month;
          const endYear = w.is_current
            ? null
            : w.end_year
            ? Number(w.end_year)
            : parsedEnd.year;
          const endMonth = w.is_current
            ? null
            : w.end_month
            ? Number(w.end_month)
            : parsedEnd.month;

          return {
            mentor_id: auth.user.id,
            company_name: String(w.company_name).trim(),
            role_title: String(w.role_title).trim(),
            employment_type: String(w.employment_type || "full_time"),
            start_month: startMonth,
            start_year: startYear,
            end_month: endMonth,
            end_year: endYear,
            is_current: Boolean(w.is_current),
            description: w.description ? String(w.description).trim() : null,
            sort_order: idx,
          };
        });

      if (cleanExp.length > 0) {
        await auth.supabase.from("mentor_work_experiences").insert(cleanExp);
      }
    }

    // Sync normalized education history
    if (Array.isArray(body?.education)) {
      await auth.supabase
        .from("mentor_education")
        .delete()
        .eq("mentor_id", auth.user.id);

      const cleanEdu = body.education
        .filter((e: Record<string, unknown>) => e?.institution_name && e?.degree)
        .map((e: Record<string, unknown>, idx: number) => {
          const parsedGrad = parseYearMonth(e.graduation_date);
          const gradYear = e.graduation_year
            ? Number(e.graduation_year)
            : parsedGrad.year;
          return {
            mentor_id: auth.user.id,
            institution_name: String(e.institution_name).trim(),
            degree: String(e.degree).trim(),
            field_of_study: e.field_of_study
              ? String(e.field_of_study).trim()
              : null,
            graduation_year: gradYear,
            sort_order: idx,
          };
        });

      if (cleanEdu.length > 0) {
        await auth.supabase.from("mentor_education").insert(cleanEdu);
      }
    }

    return NextResponse.json({
      success: true,
      currentStep: savedDraft.current_step,
      completedSteps: savedDraft.completed_steps,
      lastSavedAt: savedDraft.last_saved_at,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save onboarding draft.",
      },
      { status: 500 }
    );
  }
}
