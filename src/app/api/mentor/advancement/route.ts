import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJh...";

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    const body = await request.json();
    const { requestedPricing, proposedServices, mentorId: explicitMentorId } = body;

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: authHeader ? { Authorization: authHeader } : undefined,
      },
    });

    let effectiveMentorId = explicitMentorId;
    if (!effectiveMentorId) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      effectiveMentorId = user?.id || null;
    }

    if (!effectiveMentorId) {
      return NextResponse.json(
        { error: "Unauthorized: Missing authenticated mentor session." },
        { status: 401 }
      );
    }

    // Query real completed bookings count
    const { count: completedSessionsCount } = await supabase
      .from("bookings")
      .select("*", { count: "exact", head: true })
      .eq("mentor_id", effectiveMentorId)
      .eq("status", "completed");

    // Query real ratings from session_feedback
    const { data: feedbackData } = await supabase
      .from("session_feedback")
      .select("rating")
      .eq("mentor_id", effectiveMentorId);

    const reviewsCount = feedbackData?.length || 0;
    const avgRating =
      reviewsCount > 0
        ? feedbackData!.reduce((acc, f) => acc + (f.rating || 5), 0) / reviewsCount
        : 5.0;

    // Insert advancement application record
    const { data, error } = await supabase
      .from("mentor_advancement_applications")
      .insert({
        mentor_id: effectiveMentorId,
        completed_sessions_count: completedSessionsCount || 0,
        average_rating: Math.round(avgRating * 10) / 10,
        eligible_reviews_count: reviewsCount,
        report_delivery_rate: 100.0,
        requested_pricing: requestedPricing || {},
        proposed_custom_services: proposedServices || [],
        status: "pending",
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      application: data,
    });
  } catch (err: any) {
    console.error("Advancement submission error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to submit advancement application" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    const { searchParams } = new URL(request.url);
    const mentorIdParam = searchParams.get("mentorId");

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: authHeader ? { Authorization: authHeader } : undefined,
      },
    });

    let effectiveMentorId = mentorIdParam;
    if (!effectiveMentorId) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      effectiveMentorId = user?.id || null;
    }

    if (!effectiveMentorId) {
      return NextResponse.json(
        { error: "Unauthorized: Missing authenticated mentor session." },
        { status: 401 }
      );
    }

    // 1. Fetch completed sessions count
    const { count: completedSessions } = await supabase
      .from("bookings")
      .select("*", { count: "exact", head: true })
      .eq("mentor_id", effectiveMentorId)
      .eq("status", "completed");

    // 2. Fetch feedback ratings
    const { data: feedbackData } = await supabase
      .from("session_feedback")
      .select("rating")
      .eq("mentor_id", effectiveMentorId);

    const reviewsCount = feedbackData?.length || 0;
    const avgRating =
      reviewsCount > 0
        ? feedbackData!.reduce((acc, f) => acc + (f.rating || 5), 0) / reviewsCount
        : 5.0;

    // 3. Fetch past advancement applications
    const { data: applications, error: appError } = await supabase
      .from("mentor_advancement_applications")
      .select("*")
      .eq("mentor_id", effectiveMentorId)
      .order("created_at", { ascending: false });

    return NextResponse.json({
      success: true,
      stats: {
        completedSessions: completedSessions || 0,
        targetSessions: 25,
        averageRating: Math.round(avgRating * 10) / 10,
        targetRating: 4.5,
        eligibleReviewsCount: reviewsCount,
        targetReviews: 10,
        reportDeliveryRate: 100.0,
        isMilestoneUnlocked: (completedSessions || 0) >= 25 && avgRating >= 4.5,
      },
      applications: applications || [],
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load advancement status" },
      { status: 500 }
    );
  }
}
