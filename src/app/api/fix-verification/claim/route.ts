import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const fixRequestId = String(body?.fixRequestId || "").trim();
    if (!fixRequestId) {
      return NextResponse.json({ error: "fixRequestId is required." }, { status: 400 });
    }

    const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : auth.supabase;
    const { data: row } = await db
      .from("fix_verification_requests" as never)
      .select("*")
      .eq("id", fixRequestId)
      .maybeSingle();

    const r = row as Record<string, unknown> | null;
    if (!r) {
      return NextResponse.json({ error: "Fix verification request not found." }, { status: 404 });
    }

    const isOriginal = String(r.original_mentor_id) === auth.user.id;
    const canClaim =
      (r.status === "awaiting_original_mentor" && isOriginal) ||
      r.status === "open_fallback_pool";

    if (!canClaim) {
      return NextResponse.json(
        { error: "This fix verification request cannot be claimed in its current state." },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    await db
      .from("fix_verification_requests" as never)
      .update({
        assigned_mentor_id: auth.user.id,
        status: "claimed",
        updated_at: nowIso,
      } as never)
      .eq("id", fixRequestId);

    const followUpBookingId = String(r.follow_up_booking_id || "");
    if (followUpBookingId && !isOriginal) {
      await db
        .from("bookings")
        .update({ mentor_id: auth.user.id, updated_at: nowIso })
        .eq("id", followUpBookingId);
      await db
        .from("mentor_settlements")
        .update({ mentor_id: auth.user.id, updated_at: nowIso })
        .eq("booking_id", followUpBookingId);
    }

    return NextResponse.json({
      success: true,
      fixRequestId,
      status: "claimed",
      message: "Fix Verification request claimed! Review fixes and submit your checklist.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to claim fix verification." },
      { status: 500 }
    );
  }
}
