import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import {
  computeIstUpcomingSlots,
  type RawAvailabilityException,
  type RawAvailabilitySlot,
  type RawBusyWindow,
} from "@/lib/mentors/directory-client";
import type { Database } from "@/lib/supabase/types";

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const bookingId = String(searchParams.get("bookingId") || "").trim();
    if (!bookingId) {
      return NextResponse.json(
        { error: "bookingId query parameter is required." },
        { status: 400 }
      );
    }

    const { data: booking, error: bErr } = await auth.supabase
      .from("bookings")
      .select("id, booking_ref, mentor_id, duration_minutes, session_start, status")
      .eq("id", bookingId)
      .eq("student_id", auth.user.id)
      .maybeSingle();

    if (bErr || !booking) {
      return NextResponse.json(
        { error: "Booking not found." },
        { status: 404 }
      );
    }

    const { data: pubData, error: pubErr } = await auth.supabase.rpc(
      "get_public_mentor_profile",
      { p_identifier: booking.mentor_id }
    );

    if (pubErr || !pubData || typeof pubData !== "object") {
      return NextResponse.json(
        { error: "Unable to load mentor open availability." },
        { status: 400 }
      );
    }

    const payload = pubData as {
      mentor?: {
        slots?: RawAvailabilitySlot[];
        exceptions?: RawAvailabilityException[];
        busyWindows?: RawBusyWindow[];
      };
    };

    const slots = computeIstUpcomingSlots({
      availabilitySlots: payload.mentor?.slots || [],
      exceptions: payload.mentor?.exceptions || [],
      busyWindows: payload.mentor?.busyWindows || [],
      durationMinutes: Number(booking.duration_minutes || 45),
      daysAhead: 10,
    }).filter((s) => s.status === "Available");

    return NextResponse.json({
      success: true,
      bookingId: booking.id,
      bookingRef: booking.booking_ref,
      openSlots: slots,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to fetch reschedule availability.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const bookingId = String(body?.bookingId || "").trim();
    const newSessionStart = String(body?.newSessionStart || "").trim();
    const newSessionEnd = String(body?.newSessionEnd || "").trim();
    const newSlotId = body?.newSlotId ? String(body.newSlotId).trim() : null;

    if (!bookingId || !newSessionStart || !newSessionEnd) {
      return NextResponse.json(
        {
          error:
            "bookingId, newSessionStart, and newSessionEnd are required.",
        },
        { status: 400 }
      );
    }

    const { data, error } = await auth.supabase.rpc(
      "reschedule_booking_slot" as keyof Database["public"]["Functions"] as never,
      {
        p_booking_id: bookingId,
        p_student_id: auth.user.id,
        p_new_session_start: newSessionStart,
        p_new_session_end: newSessionEnd,
        p_new_slot_id: newSlotId,
      } as never
    );

    if (error) {
      const isConflict = error.message.includes("SLOT_ALREADY_HELD_OR_BOOKED");
      return NextResponse.json(
        { error: error.message },
        { status: isConflict ? 409 : 400 }
      );
    }

    return NextResponse.json(data);
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to reschedule booking.",
      },
      { status: 500 }
    );
  }
}
