import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const fixRequestId = String(body?.fixRequestId || "").trim();
    const weaknessChecks = Array.isArray(body?.weaknessChecks) ? body.weaknessChecks : [];
    const finalRecommendation = String(body?.finalRecommendation || "").trim();

    if (!fixRequestId || weaknessChecks.length === 0 || finalRecommendation.length < 10) {
      return NextResponse.json(
        { error: "fixRequestId, weaknessChecks, and finalRecommendation (10+ chars) required." },
        { status: 400 }
      );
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

    if (
      String(r.assigned_mentor_id) !== auth.user.id &&
      String(r.original_mentor_id) !== auth.user.id
    ) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const nowIso = new Date().toISOString();
    await db
      .from("fix_verification_requests" as never)
      .update({
        assigned_mentor_id: auth.user.id,
        status: "submitted",
        weakness_checks_json: weaknessChecks,
        final_recommendation: finalRecommendation,
        submitted_at: nowIso,
        updated_at: nowIso,
      } as never)
      .eq("id", fixRequestId);

    const followUpBookingId = String(r.follow_up_booking_id || "");
    if (followUpBookingId) {
      await db
        .from("bookings")
        .update({ status: "completed", updated_at: nowIso })
        .eq("id", followUpBookingId);

      await db
        .from("mentor_settlements")
        .update({ payout_status: "eligible_for_payout", updated_at: nowIso })
        .eq("booking_id", followUpBookingId)
        .eq("payout_status", "in_escrow");
    }

    await db.rpc("create_system_notification", {
      p_user_id: String(r.student_id),
      p_title: "7-Day Fix Verification Complete",
      p_body: "Your mentor checked every fix (Fixed / Needs More Work). View side-by-side comparison in Reports.",
      p_kind: "report",
      p_dedup_key: `fix_submit_${fixRequestId}`,
    });

    return NextResponse.json({
      success: true,
      status: "submitted",
      message: "Fix verification submitted! Your ₹119.20 (80% net) payout is now eligible.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit fix verification." },
      { status: 500 }
    );
  }
}
