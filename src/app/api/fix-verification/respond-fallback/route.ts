import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const fixRequestId = String(body?.fixRequestId || "").trim();
    const choice = String(body?.choice || "") as "wait" | "reassign" | "refund";

    if (!fixRequestId || !["wait", "reassign", "refund"].includes(choice)) {
      return NextResponse.json(
        { error: "fixRequestId and choice ('wait' | 'reassign' | 'refund') required." },
        { status: 400 }
      );
    }

    const { data: reqRow } = await auth.supabase
      .from("fix_verification_requests" as never)
      .select("*")
      .eq("id", fixRequestId)
      .maybeSingle();

    const r = reqRow as Record<string, unknown> | null;
    if (!r || String(r.student_id) !== auth.user.id) {
      return NextResponse.json({ error: "Fix verification request not found." }, { status: 404 });
    }

    const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : auth.supabase;
    const nowIso = new Date().toISOString();

    if (choice === "wait") {
      const nextPriority = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      await db
        .from("fix_verification_requests" as never)
        .update({
          fallback_choice: "wait",
          priority_expires_at: nextPriority,
          updated_at: nowIso,
        } as never)
        .eq("id", fixRequestId);

      return NextResponse.json({
        success: true,
        status: r.status,
        message: "Extended original mentor priority window by another 24 hours.",
      });
    }

    if (choice === "reassign") {
      await db
        .from("fix_verification_requests" as never)
        .update({
          fallback_choice: "reassign",
          status: "open_fallback_pool",
          assigned_mentor_id: null,
          updated_at: nowIso,
        } as never)
        .eq("id", fixRequestId);

      return NextResponse.json({
        success: true,
        status: "open_fallback_pool",
        message: "Released to verified peer mentors for immediate claim.",
      });
    }

    // choice === "refund"
    await db
      .from("fix_verification_requests" as never)
      .update({
        fallback_choice: "refund",
        status: "refunded",
        updated_at: nowIso,
      } as never)
      .eq("id", fixRequestId);

    const followUpBookingId = String(r.follow_up_booking_id || "");
    if (followUpBookingId) {
      await db
        .from("bookings")
        .update({
          status: "refunded",
          payment_status: "refunded",
          cancelled_by_role: "student",
          cancellation_outcome: "fix_verification_sla_refund",
          cancellation_reason: "Original mentor did not claim within 24h window.",
          updated_at: nowIso,
        } as never)
        .eq("id", followUpBookingId);

      await db
        .from("mentor_settlements")
        .update({ payout_status: "forfeited", updated_at: nowIso })
        .eq("booking_id", followUpBookingId);

      await db.from("refunds").insert({
        booking_id: followUpBookingId,
        amount_paise: 14900,
        reason: "7-Day Fix Verification unclaimed past 24h mentor window",
        status: "initiated",
        idempotency_key: `fix_refund_${fixRequestId}`,
      } as never);
    }

    return NextResponse.json({
      success: true,
      status: "refunded",
      message: "Full ₹149 refund initiated to your original payment source.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process fallback choice." },
      { status: 500 }
    );
  }
}
