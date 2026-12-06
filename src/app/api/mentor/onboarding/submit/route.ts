import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import { MIN_MENTOR_YOE } from "@/config/qualification";
import { isMvpSelectableService } from "@/config/services";
import type { Json } from "@/lib/supabase/types";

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

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const uid = auth.user.id;

    const workExpList = Array.isArray(body?.workExperiences)
      ? (body.workExperiences as Array<Record<string, unknown>>)
      : [];
    const primaryExp =
      workExpList.find((w) => Boolean(w?.is_current) && w?.company_name) ||
      workExpList.find((w) => Boolean(w?.company_name && w?.role_title));

    const fullName = String(body?.fullName || auth.profile.full_name || "").trim();
    const phone = String(body?.phone || auth.profile.phone || "Not Provided").trim();
    const currentEmployer = String(
      body?.currentEmployer || primaryExp?.company_name || ""
    ).trim();
    const jobTitle = String(
      body?.jobTitle || primaryExp?.role_title || ""
    ).trim();
    const yearsOfExperience = Number(body?.yearsOfExperience || 0);
    const headline = String(body?.headline || "").trim();
    const bio = String(body?.bio || "").trim();
    const linkedinUrl = String(body?.linkedinUrl || "").trim();
    const timezone = String(body?.timezone || "Asia/Kolkata").trim();

    const selectedDomains = Array.isArray(body?.selectedDomains)
      ? body.selectedDomains.map((d: unknown) => String(d).trim()).filter(Boolean)
      : [];
    const selectedServices = Array.isArray(body?.selectedServices)
      ? body.selectedServices
          .map((s: unknown) => String(s).trim())
          .filter(isMvpSelectableService)
      : [];

    const verificationTrack =
      body?.verificationTrack === "alumni" ? "alumni" : "employed";
    const workEmail = String(body?.workEmail || "").trim().toLowerCase();
    const idDocumentType = String(body?.idDocumentType || "pan").trim();
    const idDocumentMasked = String(body?.idDocumentMasked || "").trim();
    const weeklyHours = Math.min(40, Math.max(1, Number(body?.weeklyHours) || 5));
    const payoutMethod = body?.payoutMethod === "bank" ? "bank" : "upi";
    const upiId = body?.upiId ? String(body.upiId).trim() : "";
    const accountNumber = body?.accountNumber ? String(body.accountNumber).trim() : "";
    const ifscCode = body?.ifscCode ? String(body.ifscCode).trim().toUpperCase() : "";

    if (!fullName || !currentEmployer || !jobTitle) {
      return NextResponse.json(
        {
          error:
            "Full name and at least one work experience entry (company and position) are required.",
        },
        { status: 400 }
      );
    }

    if (!Number.isFinite(yearsOfExperience) || yearsOfExperience < MIN_MENTOR_YOE) {
      return NextResponse.json(
        {
          error: `Minimum ${MIN_MENTOR_YOE} years of professional experience required for mentor accreditation.`,
        },
        { status: 400 }
      );
    }

    if (selectedDomains.length === 0) {
      return NextResponse.json(
        { error: "Select at least one domain specialty in Step 4." },
        { status: 400 }
      );
    }

    if (selectedServices.length === 0) {
      return NextResponse.json(
        { error: "Select at least one DreamX MVP service in Step 5." },
        { status: 400 }
      );
    }

    if (payoutMethod === "upi" && !upiId.includes("@")) {
      return NextResponse.json(
        { error: "Enter a valid UPI VPA address (e.g., name@bank) for nodal settlements." },
        { status: 400 }
      );
    }

    if (payoutMethod === "bank" && (!accountNumber || !ifscCode)) {
      return NextResponse.json(
        { error: "Enter both Bank Account Number and IFSC code for IMPS/NEFT payouts." },
        { status: 400 }
      );
    }

    // Look up latest uploaded verification document from real storage table
    const { data: uploadedDocs } = await auth.supabase
      .from("mentor_verification_documents")
      .select("id, document_category, original_file_name, storage_path")
      .eq("mentor_id", uid)
      .neq("status", "purged")
      .order("uploaded_at", { ascending: false });

    const workProofDoc = (uploadedDocs || []).find(
      (d) => d.document_category === "work_proof"
    );

    if (verificationTrack === "alumni" && !workProofDoc) {
      return NextResponse.json(
        {
          error:
            "Documentary proof (offer letter, masked Form 16, or employment certificate) is required for Documentary Verification.",
        },
        { status: 400 }
      );
    }

    // Sync work experience & education tables
    if (workExpList.length > 0) {
      await auth.supabase.from("mentor_work_experiences").delete().eq("mentor_id", uid);
      const expRows = workExpList
        .filter((w) => w?.company_name && w?.role_title)
        .map((w, idx) => {
          const parsedStart = parseYearMonth(w.start_date);
          const parsedEnd = parseYearMonth(w.end_date);
          return {
            mentor_id: uid,
            company_name: String(w.company_name).trim(),
            role_title: String(w.role_title).trim(),
            employment_type: String(w.employment_type || "full_time"),
            start_month: w.start_month ? Number(w.start_month) : parsedStart.month,
            start_year: w.start_year ? Number(w.start_year) : parsedStart.year,
            end_month: w.is_current
              ? null
              : w.end_month
              ? Number(w.end_month)
              : parsedEnd.month,
            end_year: w.is_current
              ? null
              : w.end_year
              ? Number(w.end_year)
              : parsedEnd.year,
            is_current: Boolean(w.is_current),
            description: w.description ? String(w.description).trim() : null,
            sort_order: idx,
          };
        });
      if (expRows.length > 0) {
        await auth.supabase.from("mentor_work_experiences").insert(expRows);
      }
    }

    if (Array.isArray(body?.education)) {
      await auth.supabase.from("mentor_education").delete().eq("mentor_id", uid);
      const eduRows = (body.education as Array<Record<string, unknown>>)
        .filter((e) => e?.institution_name && e?.degree)
        .map((e, idx) => {
          const parsedGrad = parseYearMonth(e.graduation_date);
          return {
            mentor_id: uid,
            institution_name: String(e.institution_name).trim(),
            degree: String(e.degree).trim(),
            field_of_study: e.field_of_study ? String(e.field_of_study).trim() : null,
            graduation_year: e.graduation_year
              ? Number(e.graduation_year)
              : parsedGrad.year,
            sort_order: idx,
          };
        });
      if (eduRows.length > 0) {
        await auth.supabase.from("mentor_education").insert(eduRows);
      }
    }

    // Persist initial recurring availability slots if passed
    if (Array.isArray(body?.availabilitySlots) && body.availabilitySlots.length > 0) {
      const { count } = await auth.supabase
        .from("mentor_availability_slots")
        .select("id", { count: "exact", head: true })
        .eq("mentor_id", uid);

      if (!count || count === 0) {
        const slotRows = body.availabilitySlots.map(
          (s: Record<string, unknown>) => ({
            mentor_id: uid,
            day_of_week: Number(s.day_of_week),
            start_time: String(s.start_time || "19:00:00"),
            end_time: String(s.end_time || "20:00:00"),
            timezone,
            is_active: s.is_active !== false,
            buffer_minutes: 15,
            min_notice_hours: 4,
          })
        );
        await auth.supabase.from("mentor_availability_slots").insert(slotRows);
      }
    }

    const { data: rpcRes, error: rpcErr } = await auth.supabase.rpc(
      "submit_mentor_onboarding",
      {
        p_user_id: uid,
        p_full_name: fullName,
        p_email: auth.profile.email || auth.user.email || "",
        p_phone: phone,
        p_current_employer: currentEmployer,
        p_job_title: jobTitle,
        p_years_of_experience: yearsOfExperience,
        p_headline: headline,
        p_bio: bio,
        p_selected_domains: selectedDomains,
        p_selected_services: selectedServices,
        p_verification_track: verificationTrack,
        p_work_email: workEmail,
        p_email_otp_verified: false, // RPC derives true verification strictly from work_email_otp_challenges
        p_work_proof_file_name: workProofDoc?.original_file_name || "",
        p_work_proof_file_url: workProofDoc?.storage_path || "",
        p_id_document_type: idDocumentType,
        p_id_document_masked: idDocumentMasked,
        p_weekly_hours: weeklyHours,
        p_payout_method: payoutMethod,
        p_upi_id: payoutMethod === "upi" ? upiId : "",
        p_account_number: payoutMethod === "bank" ? accountNumber : "",
        p_ifsc_code: payoutMethod === "bank" ? ifscCode : "",
        p_linkedin_url: linkedinUrl,
      }
    );

    if (rpcErr) {
      return NextResponse.json({ error: rpcErr.message }, { status: 400 });
    }

    // Update avatar_url if uploaded/specified
    const cleanAvatar = sanitizeAvatarUrl(body?.photoUrl);
    if (cleanAvatar) {
      await auth.supabase
        .from("profiles")
        .update({ avatar_url: cleanAvatar, updated_at: new Date().toISOString() })
        .eq("id", uid);
    }

    // Mark draft completed cleanly
    await auth.supabase.from("mentor_onboarding_drafts").upsert(
      {
        user_id: uid,
        current_step: 10,
        completed_steps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        draft_payload: body as unknown as NonNullable<Json>,
        last_saved_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

    const [{ data: updatedApp }, { data: updatedMp }, { data: updatedEvents }] =
      await Promise.all([
        auth.supabase
          .from("mentor_applications")
          .select("*")
          .eq("user_id", uid)
          .maybeSingle(),
        auth.supabase.from("mentor_profiles").select("*").eq("id", uid).maybeSingle(),
        auth.supabase
          .from("mentor_verification_events")
          .select(
            "id, actor_role, event_type, previous_status, new_status, notes, created_at"
          )
          .eq("mentor_id", uid)
          .eq("is_internal", false)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

    return NextResponse.json({
      success: true,
      result: rpcRes,
      application: updatedApp ?? null,
      mentorProfile: updatedMp ?? null,
      verificationEvents: updatedEvents ?? [],
      selectedServices,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to submit mentor onboarding.",
      },
      { status: 500 }
    );
  }
}
