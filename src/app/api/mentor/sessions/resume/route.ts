import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const bookingId = searchParams.get("bookingId");
    if (!bookingId) {
      return NextResponse.json(
        { error: "bookingId query parameter is required." },
        { status: 400 }
      );
    }

    const { data: booking, error: fetchErr } = await auth.supabase
      .from("bookings")
      .select("id, student_id, mentor_id, candidate_resume_url, status")
      .eq("id", bookingId)
      .single();

    if (fetchErr || !booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (booking.mentor_id !== auth.user.id && auth.profile.role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: Resume access scoped strictly to booked mentor." },
        { status: 403 }
      );
    }

    const adminClient = createAdminClient();
    const [{ data: docGrant }, { data: studentConsent }] = await Promise.all([
      adminClient
        .from("document_access_grants" as never)
        .select("id, document_id, is_active")
        .eq("booking_id", booking.id)
        .eq("student_id", booking.student_id)
        .maybeSingle(),
      adminClient
        .from("user_privacy_consents" as never)
        .select("allow_mentor_doc_sharing")
        .eq("user_id", booking.student_id)
        .maybeSingle(),
    ]);

    const grantRow = docGrant as { id?: string; document_id?: string | null; is_active?: boolean } | null;
    const consentRow = studentConsent as { allow_mentor_doc_sharing?: boolean } | null;
    if (
      auth.profile.role !== "admin" &&
      ((grantRow && grantRow.is_active === false) ||
        (consentRow && consentRow.allow_mentor_doc_sharing === false))
    ) {
      return NextResponse.json(
        {
          error:
            "Access Revoked: The candidate has revoked document sharing for this booking in Privacy & Data Control.",
        },
        { status: 403 }
      );
    }

    const bookingExt = booking as Record<string, unknown>;
    let rawUrl =
      bookingExt.is_anonymous_mode === true
        ? (bookingExt.redacted_resume_path as string | null) || null
        : booking.candidate_resume_url;

    const logResumeAccess = async (accessKind = "resume_signed_url") => {
      await adminClient.from("document_access_logs" as never).insert({
        document_id: grantRow?.document_id ?? null,
        booking_id: booking.id,
        student_id: booking.student_id,
        accessor_id: auth.user.id,
        accessor_role: auth.profile.role,
        access_kind: accessKind,
      } as never);
    };

    // Fallback: resolve candidate's profile resume if booking predated forwarding or Smart Match didn't attach explicitly
    if (!rawUrl && bookingExt.is_anonymous_mode !== true && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const admin = createAdminClient();
      const { data: sp } = await admin
        .from("student_profiles")
        .select("resume_url, privacy_settings")
        .eq("id", booking.student_id)
        .maybeSingle();

      const privacy = (sp?.privacy_settings as Record<string, unknown> | null) || {};
      const shareAllowed = privacy.share_resume_with_booked_mentors !== false;
      if (shareAllowed && sp?.resume_url) {
        rawUrl = sp.resume_url;
      }
    }

    if (!rawUrl) {
      return NextResponse.json(
        { error: "Candidate has not uploaded or shared a resume for this booking." },
        { status: 404 }
      );
    }

    if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
      await logResumeAccess("resume_external_url");
      return NextResponse.json({ success: true, signedUrl: rawUrl });
    }

    const bucket = process.env.SUPABASE_STORAGE_BUCKET_RESUMES || "resumes";
    const cleanPath = rawUrl.replace(/^storage:\/\/resumes\//, "");

    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const admin = createAdminClient();
      const { data: signed, error: signErr } = await admin.storage
        .from(bucket)
        .createSignedUrl(cleanPath, 300);

      if (signErr || !signed?.signedUrl) {
        return NextResponse.json(
          { error: signErr?.message || "Failed to create signed resume URL." },
          { status: 400 }
        );
      }

      await logResumeAccess(
        bookingExt.is_anonymous_mode === true ? "anonymous_redacted_resume" : "resume_signed_url"
      );
      return NextResponse.json({
        success: true,
        signedUrl: signed.signedUrl,
        expiresInSeconds: 300,
      });
    }

    // Fallback using authenticated booked-mentor RLS storage policy ("Booked mentors can view candidate resume")
    const { data: signed, error: signErr } = await auth.supabase.storage
      .from(bucket)
      .createSignedUrl(cleanPath, 300);

    if (signErr || !signed?.signedUrl) {
      return NextResponse.json(
        {
          error:
            signErr?.message ||
            "Unable to sign private candidate resume file without SUPABASE_SERVICE_ROLE_KEY or active booked storage access.",
        },
        { status: 503 }
      );
    }

    await logResumeAccess(
      bookingExt.is_anonymous_mode === true ? "anonymous_redacted_resume" : "resume_signed_url"
    );
    return NextResponse.json({
      success: true,
      signedUrl: signed.signedUrl,
      expiresInSeconds: 300,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch resume." },
      { status: 500 }
    );
  }
}
