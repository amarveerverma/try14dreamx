import { NextRequest, NextResponse } from "next/server";
import { requireAdminActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(request: NextRequest) {
  const actor = await requireAdminActor(request);
  if (!actor.ok) return actor.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      bookingId?: string;
      reason?: string;
    };

    const bookingId = String(body.bookingId || "").trim();
    const reason = String(body.reason || "").trim();

    if (!bookingId) {
      return NextResponse.json({ error: "bookingId is required." }, { status: 400 });
    }
    if (reason.length < 8) {
      return NextResponse.json(
        {
          error:
            "Audited justification reason (at least 8 characters) is strictly required before unmasking an Anonymous Mode booking.",
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: bookingRaw, error: bErr } = await admin
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .maybeSingle();

    const booking = bookingRaw as Record<string, unknown> | null;
    if (bErr || !booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const { error: auditErr } = await admin
      .from("admin_unmask_audit_logs" as never)
      .insert({
        admin_id: actor.user.id,
        booking_id: String(booking.id),
        reason,
      } as never);

    if (auditErr) {
      return NextResponse.json({ error: auditErr.message }, { status: 500 });
    }

    const { data: studentProfile } = await admin
      .from("profiles")
      .select("id, full_name, email, phone")
      .eq("id", String(booking.student_id))
      .maybeSingle();

    return NextResponse.json({
      success: true,
      auditedAt: new Date().toISOString(),
      bookingRef: (booking.booking_ref as string | null) || null,
      candidateAlias: (booking.candidate_alias as string | null) || null,
      student: studentProfile || { id: String(booking.student_id), full_name: "Unknown Candidate", email: null, phone: null },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to unmask booking identity." },
      { status: 500 }
    );
  }
}
