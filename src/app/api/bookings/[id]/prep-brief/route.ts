import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { runPrivacySafetyScan } from "@/lib/ai/career-engine-ai";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const { id: bookingId } = await context.params;
    const { data: booking } = await auth.supabase
      .from("bookings")
      .select("id, student_id, mentor_id, service_code, status, session_start")
      .eq("id", bookingId)
      .maybeSingle();

    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }
    if (
      booking.student_id !== auth.user.id &&
      booking.mentor_id !== auth.user.id &&
      auth.profile.role !== "admin"
    ) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const { data: brief } = await auth.supabase
      .from("booking_prep_briefs" as never)
      .select("*")
      .eq("booking_id", bookingId)
      .maybeSingle();

    return NextResponse.json({
      success: true,
      brief: brief ?? null,
      bookingStatus: booking.status,
      serviceCode: booking.service_code,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load pre-session brief." },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const { id: bookingId } = await context.params;
    const body = await request.json();

    const { data: booking } = await auth.supabase
      .from("bookings")
      .select("id, student_id, mentor_id, service_code, status, booking_ref")
      .eq("id", bookingId)
      .maybeSingle();

    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }
    if (booking.student_id !== auth.user.id) {
      return NextResponse.json(
        { error: "Only the booking student can edit this Pre-Session Brief." },
        { status: 403 }
      );
    }

    const targetRole = String(body?.targetRole || "").trim();
    const topQuestions = Array.isArray(body?.topQuestions)
      ? body.topQuestions.map((q: unknown) => String(q || "").trim()).filter(Boolean).slice(0, 2)
      : [];
    const sharedArtifactIds = Array.isArray(body?.sharedArtifactIds)
      ? body.sharedArtifactIds.map(String)
      : [];
    const serviceSpecificAnswers =
      body?.serviceSpecificAnswers && typeof body.serviceSpecificAnswers === "object"
        ? body.serviceSpecificAnswers
        : {};

    if (!targetRole || topQuestions.length === 0) {
      return NextResponse.json(
        { error: "Target Role and at least 1 specific question are required to complete your brief." },
        { status: 400 }
      );
    }

    const combinedText = [
      targetRole,
      ...topQuestions,
      ...Object.values(serviceSpecificAnswers).map(String),
    ].join(" ");
    const privacyAlert = await runPrivacySafetyScan(combinedText);

    const nowIso = new Date().toISOString();
    const { data: saved, error: upsertErr } = await auth.supabase
      .from("booking_prep_briefs" as never)
      .upsert(
        {
          booking_id: bookingId,
          student_id: auth.user.id,
          service_code: booking.service_code,
          target_role: targetRole,
          shared_artifact_ids: sharedArtifactIds,
          top_questions: topQuestions,
          service_specific_answers: serviceSpecificAnswers,
          status: "submitted",
          submitted_at: nowIso,
          updated_at: nowIso,
        } as never,
        { onConflict: "booking_id" }
      )
      .select("*")
      .single();

    if (upsertErr) {
      return NextResponse.json({ error: upsertErr.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      brief: saved,
      privacyAlert: privacyAlert.hasSensitivePii ? privacyAlert : null,
      message: "Pre-Session Brief submitted! Meet access unlocks automatically 10 minutes prior.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save pre-session brief." },
      { status: 500 }
    );
  }
}
