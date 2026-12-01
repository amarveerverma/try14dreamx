import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const uid = auth.user.id;
    const [{ data: slots }, { data: exceptions }, { data: bookings }] =
      await Promise.all([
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
        auth.supabase
          .from("bookings")
          .select("id, booking_ref, service_code, session_start, session_end, status")
          .eq("mentor_id", uid)
          .in("status", ["held", "confirmed", "in_progress"])
          .gte("session_end", new Date().toISOString())
          .order("session_start", { ascending: true }),
      ]);

    return NextResponse.json({
      success: true,
      slots: slots || [],
      exceptions: exceptions || [],
      upcomingBookings: bookings || [],
      isAcceptingDirectBookings:
        auth.mentorProfile?.is_accepting_direct_bookings ?? true,
      isAcceptingSmartMatch:
        auth.mentorProfile?.is_accepting_smart_match ?? true,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch availability." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const uid = auth.user.id;

    // Optional booking preference toggles
    if (
      typeof body?.isAcceptingDirectBookings === "boolean" ||
      typeof body?.isAcceptingSmartMatch === "boolean"
    ) {
      await auth.supabase
        .from("mentor_profiles")
        .update({
          ...(typeof body.isAcceptingDirectBookings === "boolean"
            ? { is_accepting_direct_bookings: body.isAcceptingDirectBookings }
            : {}),
          ...(typeof body.isAcceptingSmartMatch === "boolean"
            ? { is_accepting_smart_match: body.isAcceptingSmartMatch }
            : {}),
          updated_at: new Date().toISOString(),
        })
        .eq("id", uid);
    }

    if (Array.isArray(body?.slots)) {
      const normalized = body.slots.map((s: Record<string, unknown>) => ({
        mentor_id: uid,
        day_of_week: Number(s.day_of_week ?? s.dayOfWeek),
        start_time: String(s.start_time ?? s.startTime),
        end_time: String(s.end_time ?? s.endTime),
        timezone: "Asia/Kolkata",
        is_active: s.is_active !== false && s.isActive !== false,
        buffer_minutes: Math.max(0, Number(s.buffer_minutes ?? s.bufferMinutes ?? 15)),
        min_notice_hours: Math.max(1, Number(s.min_notice_hours ?? s.minNoticeHours ?? 4)),
      }));

      for (const s of normalized) {
        if (s.day_of_week < 0 || s.day_of_week > 6) {
          return NextResponse.json(
            { error: "day_of_week must be between 0 (Sun) and 6 (Sat)." },
            { status: 400 }
          );
        }
        if (!s.start_time || !s.end_time || s.start_time >= s.end_time) {
          return NextResponse.json(
            { error: "Slot end_time must be strictly after start_time." },
            { status: 400 }
          );
        }
      }

      await auth.supabase
        .from("mentor_availability_slots")
        .delete()
        .eq("mentor_id", uid);

      if (normalized.length > 0) {
        const { error: insertErr } = await auth.supabase
          .from("mentor_availability_slots")
          .insert(normalized);
        if (insertErr) {
          return NextResponse.json({ error: insertErr.message }, { status: 400 });
        }
      }
    }

    const { data: updatedSlots } = await auth.supabase
      .from("mentor_availability_slots")
      .select("*")
      .eq("mentor_id", uid)
      .order("day_of_week", { ascending: true });

    return NextResponse.json({
      success: true,
      slots: updatedSlots || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save availability." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const exceptionDate = String(body?.exceptionDate || "").trim();
    const exceptionType =
      body?.exceptionType === "override" ? "override" : "blocked";
    const reason = body?.reason ? String(body.reason).trim() : null;
    const startTime = body?.startTime ? String(body.startTime) : null;
    const endTime = body?.endTime ? String(body.endTime) : null;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(exceptionDate)) {
      return NextResponse.json(
        { error: "Valid YYYY-MM-DD exceptionDate is required." },
        { status: 400 }
      );
    }

    if (exceptionType === "blocked") {
      // Prevent silently blocking a day that already has confirmed upcoming sessions
      const { data: conflicts } = await auth.supabase
        .from("bookings")
        .select("id, booking_ref, session_start")
        .eq("mentor_id", auth.user.id)
        .in("status", ["confirmed", "in_progress"])
        .gte("session_start", `${exceptionDate}T00:00:00+05:30`)
        .lte("session_start", `${exceptionDate}T23:59:59+05:30`);

      if (conflicts && conflicts.length > 0) {
        return NextResponse.json(
          {
            error: `Cannot block ${exceptionDate}: you already have ${conflicts.length} confirmed session(s) on that day (${conflicts[0].booking_ref}). Cancel or reschedule first.`,
          },
          { status: 409 }
        );
      }
    } else if (!startTime || !endTime || startTime >= endTime) {
      return NextResponse.json(
        { error: "Override requires startTime < endTime." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.supabase
      .from("mentor_availability_exceptions")
      .insert({
        mentor_id: auth.user.id,
        exception_date: exceptionDate,
        exception_type: exceptionType,
        start_time: exceptionType === "override" ? startTime : null,
        end_time: exceptionType === "override" ? endTime : null,
        reason,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, exception: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save date exception." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const exceptionId = searchParams.get("exceptionId");
    if (!exceptionId) {
      return NextResponse.json(
        { error: "exceptionId is required." },
        { status: 400 }
      );
    }

    const { error } = await auth.supabase
      .from("mentor_availability_exceptions")
      .delete()
      .eq("id", exceptionId)
      .eq("mentor_id", auth.user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to remove exception." },
      { status: 500 }
    );
  }
}
