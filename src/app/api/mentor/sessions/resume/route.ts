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
      .select("id, mentor_id, candidate_resume_url, status")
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

    const rawUrl = booking.candidate_resume_url;
    if (!rawUrl) {
      return NextResponse.json(
        { error: "Candidate did not attach a resume for this booking." },
        { status: 404 }
      );
    }

    if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
      return NextResponse.json({ success: true, signedUrl: rawUrl });
    }

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        {
          error:
            "SUPABASE_SERVICE_ROLE_KEY is required on the server to sign private candidate resume files.",
        },
        { status: 503 }
      );
    }

    const bucket = process.env.SUPABASE_STORAGE_BUCKET_RESUMES || "resumes";
    const cleanPath = rawUrl.replace(/^storage:\/\/resumes\//, "");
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
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch resume." },
      { status: 500 }
    );
  }
}
