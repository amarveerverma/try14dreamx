import { NextRequest, NextResponse } from "next/server";
import { requireAdminActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";
import type { ServiceCode } from "@/lib/supabase/types";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminActor(request);
    if (!auth.ok) return auth.response;

    const db = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createAdminClient()
      : auth.supabase;

    const { searchParams } = new URL(request.url);
    const documentId = searchParams.get("signedDocId");

    // On-demand time-limited signed URL generation for an individual document
    if (documentId) {
      const { data: doc, error: docErr } = await db
        .from("mentor_verification_documents")
        .select("id, mentor_id, storage_bucket, storage_path, original_file_name")
        .eq("id", documentId)
        .single();

      if (docErr || !doc) {
        return NextResponse.json({ error: "Document not found." }, { status: 404 });
      }

      if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
        return NextResponse.json(
          {
            error:
              "SUPABASE_SERVICE_ROLE_KEY is required on the server to mint cross-user signed verification URLs.",
          },
          { status: 503 }
        );
      }

      const adminStorage = createAdminClient();
      const { data: signed, error: signErr } = await adminStorage.storage
        .from(doc.storage_bucket || "mentor-verification")
        .createSignedUrl(doc.storage_path, 300);

      if (signErr || !signed?.signedUrl) {
        return NextResponse.json(
          { error: signErr?.message || "Failed to generate signed URL." },
          { status: 400 }
        );
      }

      await db.from("mentor_verification_events").insert({
        mentor_id: doc.mentor_id,
        actor_id: auth.user.id,
        actor_role: "admin",
        event_type: "document_viewed_by_admin",
        notes: `Admin generated signed view link for ${doc.original_file_name}`,
        is_internal: true,
        metadata: { document_id: doc.id },
      });

      return NextResponse.json({
        success: true,
        signedUrl: signed.signedUrl,
        expiresInSeconds: 300,
      });
    }

    const [
      { data: applications, error: appErr },
      { data: mentorProfiles },
      { data: approvals },
      { data: documents },
      { data: assessments },
      { data: appeals },
      { data: events },
    ] = await Promise.all([
      db
        .from("mentor_applications")
        .select("*")
        .order("created_at", { ascending: false }),
      db.from("mentor_profiles").select("*"),
      db
        .from("mentor_service_approvals")
        .select("*")
        .order("updated_at", { ascending: false }),
      db
        .from("mentor_verification_documents")
        .select("*")
        .order("uploaded_at", { ascending: false }),
      db
        .from("mentor_service_assessments")
        .select("*")
        .order("created_at", { ascending: false }),
      db
        .from("assessment_appeals")
        .select("*")
        .order("created_at", { ascending: false }),
      db
        .from("mentor_verification_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

    if (appErr) {
      return NextResponse.json({ error: appErr.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      applications: applications || [],
      mentorProfiles: mentorProfiles || [],
      serviceApprovals: approvals || [],
      documents: documents || [],
      assessments: assessments || [],
      appeals: appeals || [],
      events: events || [],
      hasServiceRoleKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load verification queue." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminActor(request);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const kind = String(body?.kind || "");

    if (kind === "mentor_verification") {
      const mentorId = String(body?.mentorId || "");
      const action = String(body?.action || "");
      const reviewerNotes = body?.reviewerNotes ? String(body.reviewerNotes) : undefined;
      const internalNotes = body?.internalNotes ? String(body.internalNotes) : undefined;

      if (!mentorId || !action) {
        return NextResponse.json(
          { error: "mentorId and action are required." },
          { status: 400 }
        );
      }

      const { data, error } = await auth.supabase.rpc(
        "admin_review_mentor_verification",
        {
          p_mentor_id: mentorId,
          p_action: action,
          p_reviewer_notes: reviewerNotes,
          p_internal_notes: internalNotes,
        }
      );

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      return NextResponse.json({ success: true, result: data });
    }

    if (kind === "service_qualification") {
      const mentorId = String(body?.mentorId || "");
      const serviceCode = String(body?.serviceCode || "") as ServiceCode;
      const decision = String(body?.decision || "");
      const reviewerNotes = body?.reviewerNotes ? String(body.reviewerNotes) : undefined;
      const assessmentId = body?.assessmentId ? String(body.assessmentId) : undefined;

      if (!mentorId || !serviceCode || !decision) {
        return NextResponse.json(
          { error: "mentorId, serviceCode, and decision are required." },
          { status: 400 }
        );
      }

      const { data, error } = await auth.supabase.rpc(
        "admin_review_service_qualification",
        {
          p_mentor_id: mentorId,
          p_service_code: serviceCode,
          p_decision: decision,
          p_reviewer_notes: reviewerNotes,
          p_assessment_id: assessmentId,
        }
      );

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      return NextResponse.json({ success: true, result: data });
    }

    if (kind === "appeal_decision") {
      const appealId = String(body?.appealId || "");
      const decision = body?.decision === "approved" ? "approved" : "rejected";
      const reviewerNotes = String(body?.reviewerNotes || "").trim();

      if (!appealId) {
        return NextResponse.json({ error: "appealId is required." }, { status: 400 });
      }

      const { data: appealRow, error: appealFetchErr } = await auth.supabase
        .from("assessment_appeals")
        .select("*")
        .eq("id", appealId)
        .single();

      if (appealFetchErr || !appealRow) {
        return NextResponse.json({ error: "Appeal not found." }, { status: 404 });
      }

      await auth.supabase
        .from("assessment_appeals")
        .update({
          status: decision,
          reviewer_id: auth.user.id,
          reviewer_notes: reviewerNotes || null,
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", appealId);

      // On approved appeal, grant immediate retake OR approve service if requested
      const rpcDecision =
        decision === "approved"
          ? body?.grantApprovalDirectly
            ? "approve"
            : "allow_retake"
          : "reject";

      await auth.supabase.rpc("admin_review_service_qualification", {
        p_mentor_id: appealRow.mentor_id,
        p_service_code: appealRow.service_code,
        p_decision: rpcDecision,
        p_reviewer_notes: reviewerNotes || `Appeal ${decision} by Admin.`,
        p_assessment_id: appealRow.assessment_id,
      });

      return NextResponse.json({ success: true, appealId, decision });
    }

    return NextResponse.json(
      { error: "Unknown admin verification review kind." },
      { status: 400 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin verification review failed." },
      { status: 500 }
    );
  }
}
