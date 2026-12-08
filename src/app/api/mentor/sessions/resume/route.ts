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

    let rawUrl = booking.candidate_resume_url;

    // Fallback: resolve candidate's profile resume if booking predated forwarding or Smart Match didn't attach explicitly
    if (!rawUrl && process.env.SUPABASE_SERVICE_ROLE_KEY) {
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
