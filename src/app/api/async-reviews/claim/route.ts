import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const asyncReviewId = String(body?.asyncReviewId || "").trim();
    if (!asyncReviewId) {
      return NextResponse.json({ error: "asyncReviewId is required." }, { status: 400 });
    }

    const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : auth.supabase;
    const { data: row } = await db
      .from("async_reviews" as never)
      .select("*")
      .eq("id", asyncReviewId)
      .maybeSingle();

    const r = row as Record<string, unknown> | null;
    if (!r) {
      return NextResponse.json({ error: "Async review not found." }, { status: 404 });
    }

    if (r.status !== "queued") {
      return NextResponse.json(
        { error: "This Async Roast request has already been claimed." },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    await db
      .from("async_reviews" as never)
      .update({
        mentor_id: auth.user.id,
        status: "claimed",
        updated_at: nowIso,
      } as never)
      .eq("id", asyncReviewId)
      .eq("status", "queued");

    const bookingId = String(r.booking_id || "");
    if (bookingId) {
      await db
        .from("bookings")
        .update({ mentor_id: auth.user.id, updated_at: nowIso })
        .eq("id", bookingId);
      await db
        .from("mentor_settlements")
        .update({ mentor_id: auth.user.id, updated_at: nowIso })
        .eq("booking_id", bookingId);
    }

    return NextResponse.json({
      success: true,
      asyncReviewId,
      status: "claimed",
      message: "Async Roast claimed! Submit your structured teardown within 48h SLA.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to claim async review." },
      { status: 500 }
    );
  }
}
