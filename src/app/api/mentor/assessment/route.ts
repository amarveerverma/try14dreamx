import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { evaluateAssessmentSubmission, SERVICE_BLUEPRINTS } from "@/lib/assessment/engine";
import type { ServiceCode } from "@/lib/supabase/types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJh...";

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    const body = await request.json();
    const { serviceCode, transcripts, mentorId: explicitMentorId } = body;

    if (!serviceCode || !Array.isArray(transcripts)) {
      return NextResponse.json(
        { error: "Missing required parameters: serviceCode and transcripts array are required." },
        { status: 400 }
      );
    }

    const code = serviceCode as ServiceCode;
    if (!SERVICE_BLUEPRINTS[code]) {
      return NextResponse.json(
        { error: `Invalid service code: ${serviceCode}` },
        { status: 400 }
      );
    }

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

    // Run deterministic multi-evaluator scoring engine
    const evaluation = evaluateAssessmentSubmission(code, transcripts);

    // If an authenticated mentor is present, persist to database
    let persistedRecordId: string | null = null;
    if (effectiveMentorId) {
      try {
        // Query current attempt number
        const { data: existingAttempts } = await supabase
          .from("mentor_service_assessments")
          .select("attempt_number")
          .eq("mentor_id", effectiveMentorId)
          .eq("service_code", code)
          .order("attempt_number", { ascending: false })
          .limit(1);

        const nextAttempt = (existingAttempts?.[0]?.attempt_number || 0) + 1;

        // Insert new assessment attempt record
        const { data: inserted, error: insertError } = await supabase
          .from("mentor_service_assessments")
          .insert({
            mentor_id: effectiveMentorId,
            service_code: code,
            status: evaluation.status,
            total_score: evaluation.totalScore,
            challenger_score: evaluation.challengerScore,
            coaching_score: evaluation.coachingScore,
            alignment_score: evaluation.alignmentScore,
            critical_gates_passed: evaluation.criticalGatesPassed,
            evaluator_feedback: evaluation.feedback as any,
            question_transcripts: transcripts as any,
            attempt_number: nextAttempt,
            completed_at: new Date().toISOString(),
          })
          .select("id")
          .single();

        if (!insertError && inserted) {
          persistedRecordId = inserted.id;

          // If auto-approved (passed, score >= 85, critical gates passed)
          if (evaluation.status === "passed") {
            // Update or insert mentor_service_approvals
            await supabase
              .from("mentor_service_approvals")
              .upsert({
                mentor_id: effectiveMentorId,
                service_code: code,
                status: "approved",
                approved_at: new Date().toISOString(),
              }, { onConflict: "mentor_id,service_code" });

            // Ensure service is in mentor_profiles.approved_services
            const { data: profile } = await supabase
              .from("mentor_profiles")
              .select("approved_services")
              .eq("id", effectiveMentorId)
              .single();

            const currentApproved: string[] = profile?.approved_services || [];
            if (!currentApproved.includes(code)) {
              await supabase
                .from("mentor_profiles")
                .update({
                  approved_services: [...currentApproved, code] as ServiceCode[],
                })
                .eq("id", effectiveMentorId);
            }
          }
        }
      } catch (dbErr) {
        console.warn("Could not persist assessment to database directly (fallback mode):", dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      serviceCode: code,
      serviceTitle: SERVICE_BLUEPRINTS[code].serviceTitle,
      assessmentId: persistedRecordId,
      evaluation,
    });
  } catch (error: any) {
    console.error("Assessment evaluation error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error evaluating assessment" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    const { searchParams } = new URL(request.url);
    const serviceCode = searchParams.get("serviceCode");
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
        { error: "Unauthorized: Missing user authentication." },
        { status: 401 }
      );
    }

    let query = supabase
      .from("mentor_service_assessments")
      .select("*")
      .eq("mentor_id", effectiveMentorId)
      .order("created_at", { ascending: false });

    if (serviceCode) {
      query = query.eq("service_code", serviceCode as ServiceCode);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      assessments: data || [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to retrieve assessments" },
      { status: 500 }
    );
  }
}
