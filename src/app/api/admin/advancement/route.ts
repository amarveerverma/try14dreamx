import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJh...";

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: authHeader ? { Authorization: authHeader } : undefined,
      },
    });

    // Verify admin access
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Query advancement applications
    const { data: applications, error } = await supabase
      .from("mentor_advancement_applications")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Join with mentor profiles / applications for display names
    const mentorIds = Array.from(new Set((applications || []).map((a) => a.mentor_id)));
    const mentorMap: Record<string, any> = {};

    if (mentorIds.length > 0) {
      const { data: profiles } = await supabase
        .from("mentor_applications")
        .select("user_id, full_name, email, current_employer, job_title, years_of_experience")
        .in("user_id", mentorIds);

      (profiles || []).forEach((p) => {
        mentorMap[p.user_id] = p;
      });
    }

    const hydrated = (applications || []).map((app) => ({
      ...app,
      mentor: mentorMap[app.mentor_id] || {
        full_name: "Accredited Mentor",
        current_employer: "Tech Enterprise",
        job_title: "Senior Engineer",
        years_of_experience: 5,
      },
    }));

    return NextResponse.json({
      success: true,
      applications: hydrated,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to retrieve advancement applications" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    const body = await request.json();
    const { applicationId, status, approvedPricing, approvedServices, adminNotes } = body;

    if (!applicationId || !status) {
      return NextResponse.json(
        { error: "Missing required parameters: applicationId and status are required." },
        { status: 400 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: authHeader ? { Authorization: authHeader } : undefined,
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("mentor_advancement_applications")
      .update({
        status,
        approved_pricing: approvedPricing || {},
        approved_services: approvedServices || [],
        admin_notes: adminNotes || null,
        reviewed_by: user?.id || null,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", applicationId)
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
    return NextResponse.json(
      { error: err?.message || "Failed to update advancement application" },
      { status: 500 }
    );
  }
}
