import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const bookingId = String(body?.bookingId || "");

    if (!bookingId) {
      return NextResponse.json(
        { error: "bookingId is required." },
        { status: 400 }
      );
    }

    const { data: booking, error: fetchErr } = await auth.supabase
      .from("bookings")
      .select("id, mentor_id, student_id, status")
      .eq("id", bookingId)
      .single();

    if (fetchErr || !booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (booking.mentor_id !== auth.user.id) {
      return NextResponse.json(
        { error: "Forbidden: You are not the assigned mentor for this booking." },
        { status: 403 }
      );
    }

    if (!["confirmed", "in_progress", "completed"].includes(booking.status)) {
      return NextResponse.json(
        { error: `Booking in status "${booking.status}" cannot be completed.` },
        { status: 400 }
      );
    }

    const { error: updateErr } = await auth.supabase
      .from("bookings")
      .update({
        status: "completed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", bookingId)
      .eq("mentor_id", auth.user.id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }

    const db = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createAdminClient()
      : auth.supabase;

    const { count: completedTotal } = await db
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("mentor_id", auth.user.id)
      .eq("status", "completed");

    await auth.supabase
      .from("mentor_profiles")
      .update({
        completed_sessions_count: completedTotal || 0,
        updated_at: new Date().toISOString(),
      })
      .eq("id", auth.user.id);

    return NextResponse.json({
      success: true,
      bookingId,
      status: "completed",
      completedSessionsCount: completedTotal || 0,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to complete session." },
      { status: 500 }
    );
  }
}
