import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";
import { validateAsyncVideoLink } from "@/lib/media/async-video-provider";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const asyncReviewId = String(body?.asyncReviewId || "").trim();
    const verdictSummary = String(body?.verdictSummary || "").trim();
    const top3Fixes = Array.isArray(body?.top3Fixes)
      ? body.top3Fixes.map((f: unknown) => String(f || "").trim()).filter(Boolean).slice(0, 3)
      : [];
    const lineByLineFindings = String(body?.lineByLineFindings || "").trim();

    if (!asyncReviewId || verdictSummary.length < 15 || top3Fixes.length === 0) {
      return NextResponse.json(
        {
          error:
            "asyncReviewId, verdictSummary (15+ chars), and at least 1 Top Fix are required.",
        },
        { status: 400 }
      );
    }

    const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : auth.supabase;
    const { data: row } = await db
      .from("async_reviews" as never)
      .select("*")
      .eq("id", asyncReviewId)
      .maybeSingle();

    const r = row as Record<string, unknown> | null;
    if (!r || String(r.mentor_id) !== auth.user.id) {
      return NextResponse.json(
        { error: "Async review not found or not assigned to you." },
        { status: 403 }
      );
    }

    const bookingId = String(r.booking_id || "");
    const { data: bookingMeta } = bookingId
      ? await db
          .from("bookings")
          .select("id")
          .eq("id", bookingId)
          .maybeSingle()
      : { data: null };
    void bookingMeta;

    // Validate optional <=5m mentor video URL
    const videoCheck = validateAsyncVideoLink(body?.mentorVideoLink, { isAnonymousMode: false });
    if (!videoCheck.valid) {
      return NextResponse.json({ error: videoCheck.error }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    const teardownPayload = {
      verdictSummary,
      top3Fixes,
      lineByLineFindings,
      submittedByMentorId: auth.user.id,
    };

    await db
      .from("async_reviews" as never)
      .update({
        mentor_teardown_json: teardownPayload,
        mentor_video_link: videoCheck.normalizedUrl,
        status: "submitted",
        submitted_at: nowIso,
        updated_at: nowIso,
      } as never)
      .eq("id", asyncReviewId);

    if (bookingId) {
      await db
        .from("bookings")
        .update({ status: "completed", updated_at: nowIso })
        .eq("id", bookingId);

      await db
        .from("mentor_settlements")
        .update({ payout_status: "eligible_for_payout", updated_at: nowIso })
        .eq("booking_id", bookingId)
        .eq("payout_status", "in_escrow");
    }

    await db.rpc("create_system_notification", {
      p_user_id: String(r.student_id),
      p_title: "Your Async Roast & Fix Teardown is Ready",
      p_body: "Your mentor delivered structured Roast & Fix findings + Top-3 fixes.",
      p_kind: "report",
      p_dedup_key: `async_submit_${asyncReviewId}`,
    });

    return NextResponse.json({
      success: true,
      status: "submitted",
      message: "Async Roast & Fix submitted! Your 80% escrow payout is now eligible.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit async teardown." },
      { status: 500 }
    );
  }
}
