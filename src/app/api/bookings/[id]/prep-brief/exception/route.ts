import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const { id: bookingId } = await context.params;
    const body = await request.json();
    const reason = String(body?.reason || "").trim();

    if (reason.length < 8) {
      return NextResponse.json(
        { error: "Please share a brief reason (8+ chars) for requesting a Meet link exception." },
        { status: 400 }
      );
    }

    const { data: booking } = await auth.supabase
      .from("bookings")
      .select("id, student_id, mentor_id, service_code")
      .eq("id", bookingId)
      .maybeSingle();

    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const isAdmin = auth.profile.role === "admin";
    const isOwner = booking.student_id === auth.user.id;
    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    // Paid bookings are never auto-cancelled; legitimate urgent exceptions grant immediate Meet unlock cleanly
    const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : auth.supabase;
    const nowIso = new Date().toISOString();

    const { data: updated, error: upsertErr } = await db
      .from("booking_prep_briefs" as never)
      .upsert(
        {
          booking_id: bookingId,
          student_id: booking.student_id,
          service_code: booking.service_code,
          target_role: "Approved Emergency Exception",
          top_questions: ["Verbal / live agenda to be shared on call"],
          status: "exception_approved",
          exception_reason: reason,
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
      brief: updated,
      message: "Exception recorded. Your Meet link will unlock at T-10m without cancellation.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to approve brief exception." },
      { status: 500 }
    );
  }
}
