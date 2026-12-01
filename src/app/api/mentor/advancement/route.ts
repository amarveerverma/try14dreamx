import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import {
  ADVANCEMENT_REQUIREMENTS,
  CUSTOM_PRICING_BOUNDS,
  evaluateAdvancementEligibility,
  type AccountStandingStatus,
} from "@/config/advancement";
import { MVP_SELECTABLE_SERVICE_CODES } from "@/config/services";
import type { Json } from "@/lib/supabase/types";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const uid = auth.user.id;

    const [
      { count: completedSessions },
      { data: feedbackRows },
      { data: reportRows },
      { data: bookingIdsRes },
      { data: applications },
      { data: pricingRequests },
      { data: customProposals },
      { data: customPricing },
      { data: customServices },
      { data: advancementEvents },
    ] = await Promise.all([
      auth.supabase
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("mentor_id", uid)
        .eq("status", "completed"),
      auth.supabase
        .from("session_feedback")
        .select("rating")
        .eq("mentor_id", uid),
      auth.supabase
        .from("session_reports")
        .select("is_late, is_latest")
        .eq("mentor_id", uid)
        .eq("is_latest", true),
      auth.supabase.from("bookings").select("id").eq("mentor_id", uid),
      auth.supabase
        .from("mentor_advancement_applications")
        .select("*")
        .eq("mentor_id", uid)
        .order("created_at", { ascending: false }),
      auth.supabase
        .from("mentor_pricing_requests")
        .select("*")
        .eq("mentor_id", uid)
        .order("created_at", { ascending: false }),
      auth.supabase
        .from("mentor_custom_service_proposals")
        .select("*")
        .eq("mentor_id", uid)
        .order("created_at", { ascending: false }),
      auth.supabase
        .from("mentor_custom_pricing")
        .select("*")
        .eq("mentor_id", uid)
        .eq("is_active", true),
      auth.supabase
        .from("mentor_custom_services")
        .select("*")
        .eq("mentor_id", uid)
        .order("created_at", { ascending: false }),
      auth.supabase
        .from("advancement_events")
        .select("*")
        .eq("mentor_id", uid)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const bookingIds = (bookingIdsRes || []).map((b) => b.id);
    let unresolvedSeriousComplaints = 0;
    if (bookingIds.length > 0) {
      const { count: disputeCount } = await auth.supabase
        .from("disputes")
        .select("id", { count: "exact", head: true })
        .in("booking_id", bookingIds)
        .in("status", ["opened", "under_review", "evidence_pending"]);
      unresolvedSeriousComplaints = disputeCount || 0;
    }

    const completedCount = completedSessions || 0;
    const reviewsCount = feedbackRows?.length || 0;
    const avgRating =
      reviewsCount > 0
        ? Math.round(
            (feedbackRows!.reduce((acc, f) => acc + Number(f.rating || 0), 0) /
              reviewsCount) *
              100
          ) / 100
        : 0;

    const totalReports = reportRows?.length || 0;
    const lateReports = (reportRows || []).filter((r) => r.is_late).length;
    const onTimeSlaRate =
      totalReports > 0
        ? Math.round(((totalReports - lateReports) / totalReports) * 1000) / 10
        : 100;

    const noShowCount = auth.mentorProfile?.no_show_count || 0;
    const noShowRate =
      completedCount > 0
        ? Math.round((noShowCount / completedCount) * 1000) / 10
        : 0;

    const accountStatus = (auth.mentorProfile?.account_status ||
      auth.profile.account_status ||
      "active") as AccountStandingStatus;

    const eligibility = evaluateAdvancementEligibility({
      completedSessionsCount: completedCount,
      averageRating: avgRating,
      reviewCount: reviewsCount,
      onTimeSlaRate,
      noShowRate,
      accountStatus,
      unresolvedSeriousComplaints,
    });

    const accredited = auth.mentorProfile?.verification_status === "approved";

    return NextResponse.json({
      success: true,
      advancementStatus: auth.mentorProfile?.advancement_status || "level_1",
      accredited,
      stats: {
        completedSessions: completedCount,
        targetSessions: ADVANCEMENT_REQUIREMENTS.requiredCompletedSessions,
        averageRating: avgRating,
        targetRating: ADVANCEMENT_REQUIREMENTS.requiredMinAvgRating,
        eligibleReviewsCount: reviewsCount,
        targetReviews: ADVANCEMENT_REQUIREMENTS.requiredMinReviewsCount,
        reportDeliveryRate: onTimeSlaRate,
        targetSlaRate: ADVANCEMENT_REQUIREMENTS.requiredMinOnTimeSlaRate,
        noShowRate,
        maxNoShowRate: ADVANCEMENT_REQUIREMENTS.requiredMaxNoShowRate,
        accountStatus,
        unresolvedSeriousComplaints,
        isMilestoneUnlocked: eligibility.eligible && accredited,
        progressPct: eligibility.progressPct,
        checks: eligibility.checks,
      },
      bounds: CUSTOM_PRICING_BOUNDS,
      applications: applications || [],
      pricingRequests: pricingRequests || [],
      customProposals: customProposals || [],
      customPricing: customPricing || [],
      customServices: customServices || [],
      events: advancementEvents || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load advancement status.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const rawPricing =
      body?.requestedPricing && typeof body.requestedPricing === "object"
        ? (body.requestedPricing as Record<string, unknown>)
        : {};
    const rawProposals = Array.isArray(body?.proposedCustomServices)
      ? (body.proposedCustomServices as Array<Record<string, unknown>>)
      : [];
    const justificationNotes = String(body?.justificationNotes || "").trim();

    const cleanPricing: Record<string, number> = {};
    for (const [code, rawPrice] of Object.entries(rawPricing)) {
      if (!(MVP_SELECTABLE_SERVICE_CODES as readonly string[]).includes(code)) {
        return NextResponse.json(
          { error: `Service ${code} is not an active MVP service.` },
          { status: 400 }
        );
      }
      const pricePaise = Math.round(Number(rawPrice));
      if (
        !Number.isFinite(pricePaise) ||
        pricePaise < CUSTOM_PRICING_BOUNDS.minPricePaise ||
        pricePaise > CUSTOM_PRICING_BOUNDS.maxPricePaise
      ) {
        return NextResponse.json(
          {
            error: `Requested price for ${code} must be between ₹${
              CUSTOM_PRICING_BOUNDS.minPricePaise / 100
            } and ₹${CUSTOM_PRICING_BOUNDS.maxPricePaise / 100}.`,
          },
          { status: 400 }
        );
      }
      cleanPricing[code] = pricePaise;
    }

    const cleanProposals: Array<{
      title: string;
      category: string;
      durationMinutes: number;
      proposedPricePaise: number;
      deliverableSpec: string;
    }> = [];

    for (const p of rawProposals) {
      const title = String(p.title || "").trim();
      const category = String(p.category || "Career Strategy").trim();
      const durationMinutes = Math.max(
        15,
        Math.min(180, Math.round(Number(p.durationMinutes || 60)))
      );
      const proposedPricePaise = Math.round(
        Number(p.proposedPricePaise ?? p.pricePaise ?? 0)
      );
      const deliverableSpec = String(
        p.deliverableSpec ?? p.deliverableDescription ?? ""
      ).trim();

      if (!title || !deliverableSpec) {
        return NextResponse.json(
          {
            error:
              "Each custom service proposal requires a clear title and deliverable specification.",
          },
          { status: 400 }
        );
      }

      if (
        !Number.isFinite(proposedPricePaise) ||
        proposedPricePaise < CUSTOM_PRICING_BOUNDS.minPricePaise ||
        proposedPricePaise > CUSTOM_PRICING_BOUNDS.maxPricePaise
      ) {
        return NextResponse.json(
          {
            error: `Custom service "${title}" price must be between ₹${
              CUSTOM_PRICING_BOUNDS.minPricePaise / 100
            } and ₹${CUSTOM_PRICING_BOUNDS.maxPricePaise / 100}.`,
          },
          { status: 400 }
        );
      }

      cleanProposals.push({
        title,
        category,
        durationMinutes,
        proposedPricePaise,
        deliverableSpec,
      });
    }

    if (
      Object.keys(cleanPricing).length === 0 &&
      cleanProposals.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "Submit at least one custom pricing request or custom service proposal.",
        },
        { status: 400 }
      );
    }

    const { data: rpcResult, error: rpcError } = await auth.supabase.rpc(
      "submit_mentor_advancement_application",
      {
        p_mentor_id: auth.user.id,
        p_requested_pricing: cleanPricing as unknown as Json,
        p_proposed_custom_services: cleanProposals as unknown as Json,
        p_justification_notes: justificationNotes || undefined,
      }
    );

    if (rpcError) {
      return NextResponse.json({ error: rpcError.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      result: rpcResult,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to submit advancement application.",
      },
      { status: 500 }
    );
  }
}
