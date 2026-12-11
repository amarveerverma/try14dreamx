import { NextRequest, NextResponse } from "next/server";
import { requireAdminActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";
import type { Json } from "@/lib/supabase/types";

export async function GET(request: NextRequest) {
  const actor = await requireAdminActor(request);
  if (!actor.ok) return actor.response;

  try {
    const admin = createAdminClient();
    const [bookingsRes, smRes, asyncRes, fvRes, briefsRes] = await Promise.all([
      admin
        .from("bookings")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40),
      admin
        .from("smart_match_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("async_reviews" as never)
        .select("id, booking_id, service_code, status, sla_deadline_at")
        .order("created_at", { ascending: false })
        .limit(25),
      admin
        .from("fix_verification_requests" as never)
        .select("id, follow_up_booking_id, status, eligible_until")
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("booking_prep_briefs" as never)
        .select("booking_id, status"),
    ]);

    const userIds = Array.from(
      new Set(
        [
          ...(bookingsRes.data || []).flatMap((b) => [b.student_id, b.mentor_id]),
          ...(smRes.data || []).map((s) => s.student_id),
        ].filter(Boolean) as string[]
      )
    );

    let names: Record<string, string> = {};
    if (userIds.length > 0) {
      const { data: pRows } = await admin
        .from("profiles")
        .select("id, full_name")
        .in("id", userIds);
      names = Object.fromEntries((pRows || []).map((p) => [p.id, p.full_name || "DreamX User"]));
    }

    const briefMap = new Map(
      ((briefsRes.data || []) as Array<{ booking_id: string; status: string }>).map((b) => [
        b.booking_id,
        b.status,
      ])
    );

    const bookings = ((bookingsRes.data || []) as Array<Record<string, unknown>>).map((b) => ({
      id: String(b.id),
      bookingRef: String(b.booking_ref || ""),
      serviceCode: String(b.service_code || ""),
      mode: String(b.booking_ref || "").includes("SM")
        ? "Smart Match"
        : String(b.booking_ref || "").includes("AR")
        ? "Async Roast"
        : String(b.booking_ref || "").includes("FV")
        ? "7-Day Fix Verify"
        : "Direct Booking",
      isAnonymous: Boolean(b.is_anonymous_mode),
      candidateAlias: (b.candidate_alias as string | null) || null,
      studentName: b.is_anonymous_mode
        ? `${String(b.candidate_alias || "Candidate #ANON")} (Anon)`
        : names[String(b.student_id)] || "Candidate",
      mentorName: b.mentor_id ? names[String(b.mentor_id)] || "Assigned Mentor" : "Unassigned",
      sessionStart: b.session_start ? String(b.session_start) : null,
      amountPaise: Number(b.amount_paise || 0),
      status: String(b.status || ""),
      paymentStatus: String(b.payment_status || ""),
      briefStatus: briefMap.get(String(b.id)) || "pending",
    }));

    return NextResponse.json({
      bookings,
      smartMatchRequests: smRes.data || [],
      asyncReviews: asyncRes.data || [],
      fixVerifications: fvRes.data || [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load admin bookings." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireAdminActor(request);
  if (!actor.ok) return actor.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: "nudge_sla" | "mark_completed";
      bookingId?: string;
      reason?: string;
    };
    const bookingId = String(body.bookingId || "").trim();
    const action = body.action;
    const reason = String(body.reason || "OPS_VERIFIED_BOOKING_ACTION").trim();

    if (!bookingId || !action) {
      return NextResponse.json({ error: "bookingId and action are required." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: booking } = await admin
      .from("bookings")
      .select("id, booking_ref, mentor_id, student_id")
      .eq("id", bookingId)
      .maybeSingle();

    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (action === "nudge_sla" && booking.mentor_id) {
      await admin.from("notifications").insert({
        user_id: booking.mentor_id,
        title: `48h Deliverable SLA Reminder (${booking.booking_ref})`,
        body: "Operations escalated your structured session report reminder under DreamX 48h SLA.",
        type: "sla",
      });
    } else if (action === "mark_completed") {
      await admin
        .from("bookings")
        .update({ status: "completed" })
        .eq("id", bookingId);
    }

    await admin.from("audit_logs").insert({
      actor_id: actor.user.id,
      action: `OPS_${action.toUpperCase()}`,
      target_type: "booking",
      target_id: bookingId,
      reason_code: reason.toUpperCase().slice(0, 64),
      metadata: { booking_ref: booking.booking_ref, reason, actor_role: "admin" } as Json,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run booking action." },
      { status: 500 }
    );
  }
}
