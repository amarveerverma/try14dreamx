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
      .select("id, student_id, mentor_id")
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

    const { data: messages, error: msgErr } = await auth.supabase
      .from("booking_messages" as never)
      .select("*")
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: true });

    if (msgErr) {
      return NextResponse.json({ error: msgErr.message }, { status: 400 });
    }

    // Mark inbound messages read cleanly
    await auth.supabase
      .from("booking_messages" as never)
      .update({ read_at: new Date().toISOString() } as never)
      .eq("booking_id", bookingId)
      .neq("sender_id", auth.user.id)
      .is("read_at", null);

    return NextResponse.json({
      success: true,
      messages: messages || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch booking chat." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const { id: bookingId } = await context.params;
    const body = await request.json();
    const messageBody = String(body?.body || "").trim();
    const aiAssisted = Boolean(body?.aiAssisted);

    if (!messageBody || messageBody.length > 2500) {
      return NextResponse.json(
        { error: "Message must be between 1 and 2,500 characters." },
        { status: 400 }
      );
    }

    const { data: booking } = await auth.supabase
      .from("bookings")
      .select("id, student_id, mentor_id, booking_ref")
      .eq("id", bookingId)
      .maybeSingle();

    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    let senderRole: "student" | "mentor" | "admin" = "student";
    if (auth.profile.role === "admin") senderRole = "admin";
    else if (booking.mentor_id === auth.user.id) senderRole = "mentor";
    else if (booking.student_id === auth.user.id) senderRole = "student";
    else return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    const privacyCheck = await runPrivacySafetyScan(messageBody);

    const { data: created, error: insertErr } = await auth.supabase
      .from("booking_messages" as never)
      .insert({
        booking_id: bookingId,
        sender_id: auth.user.id,
        sender_role: senderRole,
        body: messageBody,
        ai_assisted: aiAssisted,
      } as never)
      .select("*")
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: created,
      privacyAlert: privacyCheck.hasSensitivePii ? privacyCheck : null,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send booking message." },
      { status: 500 }
    );
  }
}
