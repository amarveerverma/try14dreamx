import { NextRequest, NextResponse } from "next/server";
import { requireAdminActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";
import type { Json } from "@/lib/supabase/types";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminActor(request);
    if (!auth.ok) return auth.response;

    const db = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createAdminClient()
      : auth.supabase;

    const [
      { data: apps, error: appsErr },
      { data: pricingReqs },
      { data: customProps },
      { data: events },
    ] = await Promise.all([
      db
        .from("mentor_advancement_applications")
        .select("*")
        .order("created_at", { ascending: false }),
      db
        .from("mentor_pricing_requests")
        .select("*")
        .order("created_at", { ascending: false }),
      db
        .from("mentor_custom_service_proposals")
        .select("*")
        .order("created_at", { ascending: false }),
      db
        .from("advancement_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    if (appsErr) {
      return NextResponse.json({ error: appsErr.message }, { status: 400 });
    }

    const mentorIds = Array.from(
      new Set((apps || []).map((a) => a.mentor_id).filter(Boolean))
    );

    const [profilesRes, mentorProfilesRes] = await Promise.all([
      mentorIds.length > 0
        ? db
            .from("profiles")
            .select("id, full_name, email, account_status")
            .in("id", mentorIds)
        : Promise.resolve({
            data: [] as Array<{
              id: string;
              full_name: string | null;
              email: string | null;
              account_status: string;
            }>,
          }),
      mentorIds.length > 0
        ? db
            .from("mentor_profiles")
            .select(
              "id, current_employer, verified_company, job_title, years_of_experience, advancement_status, completed_sessions_count, rating, reviews_count"
            )
            .in("id", mentorIds)
        : Promise.resolve({
            data: [] as Array<{
              id: string;
              current_employer: string;
              verified_company: string | null;
              job_title: string;
              years_of_experience: number;
              advancement_status: string;
              completed_sessions_count: number;
              rating: number | null;
              reviews_count: number | null;
            }>,
          }),
    ]);

    const profileMap = new Map(
      (profilesRes.data || []).map((p) => [p.id, p])
    );
    const mpMap = new Map((mentorProfilesRes.data || []).map((m) => [m.id, m]));

    const enriched = (apps || []).map((app) => {
      const p = profileMap.get(app.mentor_id);
      const mp = mpMap.get(app.mentor_id);
      return {
        ...app,
        mentor: {
          full_name: p?.full_name || "Mentor",
          email: p?.email || "",
          account_status: p?.account_status || "active",
          current_employer:
            mp?.verified_company || mp?.current_employer || "Not Specified",
          job_title: mp?.job_title || "Senior Engineer",
          years_of_experience: mp?.years_of_experience || 0,
          advancement_status: mp?.advancement_status || "applied",
        },
        pricing_requests: (pricingReqs || []).filter(
          (r) => r.application_id === app.id
        ),
        custom_proposals: (customProps || []).filter(
          (c) => c.application_id === app.id
        ),
        events: (events || []).filter((e) => e.application_id === app.id),
      };
    });

    return NextResponse.json({
      success: true,
      applications: enriched,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load advancement applications.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminActor(request);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const applicationId = String(body?.applicationId || "").trim();
    const overallStatus = body?.overallStatus
      ? String(body.overallStatus)
      : undefined;
    const adminNotes = body?.adminNotes ? String(body.adminNotes).trim() : undefined;
    const pricingDecisions = Array.isArray(body?.pricingDecisions)
      ? body.pricingDecisions
      : [];
    const proposalDecisions = Array.isArray(body?.proposalDecisions)
      ? body.proposalDecisions
      : [];

    if (!applicationId) {
      return NextResponse.json(
        { error: "applicationId is required." },
        { status: 400 }
      );
    }

    if (
      overallStatus &&
      !["approved", "partially_approved", "rejected", "under_review"].includes(
        overallStatus
      )
    ) {
      return NextResponse.json(
        { error: "Invalid overallStatus value." },
        { status: 400 }
      );
    }

    const { data: result, error: rpcError } = await auth.supabase.rpc(
      "admin_review_advancement_application",
      {
        p_application_id: applicationId,
        p_pricing_decisions: pricingDecisions as unknown as Json,
        p_proposal_decisions: proposalDecisions as unknown as Json,
        p_admin_notes: adminNotes,
        p_overall_status: overallStatus,
      }
    );

    if (rpcError) {
      return NextResponse.json({ error: rpcError.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to review advancement application.",
      },
      { status: 500 }
    );
  }
}
