import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function GET(request: NextRequest) {
  const actor = await getAuthenticatedActor(request);
  if (!actor.ok) return actor.response;

  try {
    const admin = createAdminClient();

    // Ensure student's active profile resume is mirrored into student_documents if missing
    const { data: sp } = await admin
      .from("student_profiles")
      .select("resume_url, updated_at")
      .eq("id", actor.user.id)
      .maybeSingle();

    const [{ data: existingDocs }, { data: consentRow }] = await Promise.all([
      admin
        .from("student_documents" as never)
        .select("*")
        .eq("student_id", actor.user.id)
        .order("created_at", { ascending: false }),
      admin
        .from("user_privacy_consents" as never)
        .select("*")
        .eq("user_id", actor.user.id)
        .maybeSingle(),
    ]);

    const retentionDays =
      (consentRow as { retention_days?: number } | null)?.retention_days ?? 180;

    if (sp?.resume_url && (!(existingDocs || []).some((d: Record<string, unknown>) => d.storage_path === sp.resume_url))) {
      const expiresAt = new Date(Date.now() + retentionDays * 86400 * 1000).toISOString();
      await admin.from("student_documents" as never).insert({
        student_id: actor.user.id,
        doc_type: "resume",
        title: sp.resume_url.split("/").pop() || "Primary Resume PDF",
        storage_path: sp.resume_url,
        retention_expires_at: expiresAt,
      } as never);
    }

    const [docsRes, grantsRes, logsRes, bookingsRes, disputesRes] = await Promise.all([
      admin
        .from("student_documents" as never)
        .select("*")
        .eq("student_id", actor.user.id)
        .order("created_at", { ascending: false }),
      admin
        .from("document_access_grants" as never)
        .select("*")
        .eq("student_id", actor.user.id)
        .order("created_at", { ascending: false }),
      admin
        .from("document_access_logs" as never)
        .select("*")
        .eq("student_id", actor.user.id)
        .order("accessed_at", { ascending: false })
        .limit(40),
      admin
        .from("bookings")
        .select("id, booking_ref, service_code, status, mentor_id, session_start, payment_status")
        .eq("student_id", actor.user.id)
        .order("created_at", { ascending: false })
        .limit(30),
      admin
        .from("disputes")
        .select("id, booking_id, status, reason_code")
        .eq("student_id", actor.user.id)
        .in("status", ["opened", "under_review", "evidence_pending"]),
    ]);

    // Auto-seed default grants for active bookings that don't yet have a row
    const bookings = bookingsRes.data || [];
    const existingGrantBookingIds = new Set(
      ((grantsRes.data || []) as Array<{ booking_id: string }>).map((g) => g.booking_id)
    );
    const docsList = (docsRes.data || []) as Array<{ id: string }>;
    const primaryDocId = docsList[0]?.id || null;

    for (const b of bookings) {
      if (b.mentor_id && !existingGrantBookingIds.has(b.id)) {
        await admin.from("document_access_grants" as never).upsert(
          {
            document_id: primaryDocId,
            booking_id: b.id,
            student_id: actor.user.id,
            mentor_id: b.mentor_id,
            is_active: !["cancelled", "refunded"].includes(b.status),
          } as never,
          { onConflict: "booking_id,student_id" }
        );
      }
    }

    const { data: refreshedGrants } = await admin
      .from("document_access_grants" as never)
      .select("*")
      .eq("student_id", actor.user.id)
      .order("created_at", { ascending: false });

    const mentorIds = Array.from(
      new Set(
        [
          ...bookings.map((b) => b.mentor_id),
          ...((logsRes.data || []) as Array<{ accessor_id: string }>).map((l) => l.accessor_id),
        ].filter(Boolean) as string[]
      )
    );
    let actorNames: Record<string, string> = {};
    if (mentorIds.length > 0) {
      const { data: pRows } = await admin
        .from("profiles")
        .select("id, full_name")
        .in("id", mentorIds);
      actorNames = Object.fromEntries((pRows || []).map((p) => [p.id, p.full_name || "DreamX User"]));
    }

    const activeDisputeBookingIds = new Set((disputesRes.data || []).map((d) => d.booking_id));
    const hasEscrowOrDisputeHold =
      activeDisputeBookingIds.size > 0 ||
      bookings.some((b) => ["confirmed", "in_progress", "disputed"].includes(b.status));

    const bookingMap = Object.fromEntries(bookings.map((b) => [b.id, b]));

    return NextResponse.json({
      documents: docsRes.data || [],
      grants: ((refreshedGrants || []) as Array<Record<string, unknown>>).map((g) => {
        const b = bookingMap[String(g.booking_id || "")];
        return {
          ...g,
          booking_ref: b?.booking_ref || null,
          service_code: b?.service_code || null,
          booking_status: b?.status || null,
          mentor_name: b?.mentor_id ? actorNames[b.mentor_id] || "Verified Mentor" : "Unassigned",
        };
      }),
      accessLogs: ((logsRes.data || []) as Array<Record<string, unknown>>).map((l) => ({
        ...l,
        accessor_name: actorNames[String(l.accessor_id || "")] || l.accessor_role || "System",
      })),
      consents: consentRow || {
        user_id: actor.user.id,
        allow_ai_career_assistant: true,
        allow_ai_comm_safety: true,
        allow_mentor_doc_sharing: true,
        retention_days: 180,
      },
      legalHoldStatus: {
        hasLegalOrEscrowHold: hasEscrowOrDisputeHold,
        reason: activeDisputeBookingIds.size > 0
          ? "Active dispute investigation hold (payment/evidence preservation)."
          : hasEscrowOrDisputeHold
          ? "Active/upcoming booked session or escrow settlement window."
          : null,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch privacy centre." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const actor = await getAuthenticatedActor(request);
  if (!actor.ok) return actor.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: "toggle_grant" | "update_consents";
      bookingId?: string;
      isActive?: boolean;
      allowAiCareerAssistant?: boolean;
      allowAiCommSafety?: boolean;
      allowMentorDocSharing?: boolean;
      retentionDays?: number;
    };

    const admin = createAdminClient();

    if (body.action === "toggle_grant" && body.bookingId) {
      const isActive = Boolean(body.isActive);
      const { error } = await admin
        .from("document_access_grants" as never)
        .update({
          is_active: isActive,
          revoked_at: isActive ? null : new Date().toISOString(),
        } as never)
        .eq("booking_id", body.bookingId)
        .eq("student_id", actor.user.id);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, isActive });
    }

    if (body.action === "update_consents") {
      const retentionDays = Math.min(730, Math.max(30, Number(body.retentionDays ?? 180)));
      const { data, error } = await admin
        .from("user_privacy_consents" as never)
        .upsert(
          {
            user_id: actor.user.id,
            allow_ai_career_assistant: body.allowAiCareerAssistant ?? true,
            allow_ai_comm_safety: body.allowAiCommSafety ?? true,
            allow_mentor_doc_sharing: body.allowMentorDocSharing ?? true,
            retention_days: retentionDays,
            updated_at: new Date().toISOString(),
          } as never,
          { onConflict: "user_id" }
        )
        .select("*")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, consents: data });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update privacy settings." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const actor = await getAuthenticatedActor(request);
  if (!actor.ok) return actor.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: "delete_document" | "register_document";
      documentId?: string;
      docType?: string;
      title?: string;
      storagePath?: string;
    };

    const admin = createAdminClient();

    if (body.action === "register_document" && body.storagePath) {
      const { data, error } = await admin
        .from("student_documents" as never)
        .insert({
          student_id: actor.user.id,
          doc_type: body.docType || "resume",
          title: body.title || "Uploaded Document",
          storage_path: body.storagePath,
          retention_expires_at: new Date(Date.now() + 180 * 86400 * 1000).toISOString(),
        } as never)
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, document: data });
    }

    if (body.action === "delete_document" && body.documentId) {
      const { data: doc } = await admin
        .from("student_documents" as never)
        .select("id, legal_hold, legal_hold_reason, storage_path")
        .eq("id", body.documentId)
        .eq("student_id", actor.user.id)
        .maybeSingle();

      if (!doc) {
        return NextResponse.json({ error: "Document not found." }, { status: 404 });
      }
      const docTyped = doc as { legal_hold?: boolean; legal_hold_reason?: string; storage_path?: string };
      if (docTyped.legal_hold) {
        return NextResponse.json(
          {
            error: `Cannot purge document under active legal/dispute hold: ${docTyped.legal_hold_reason || "Dispute preservation"}`,
          },
          { status: 409 }
        );
      }

      // Check active open dispute on student
      const { data: openDisputes } = await admin
        .from("disputes")
        .select("id")
        .eq("student_id", actor.user.id)
        .in("status", ["opened", "under_review", "evidence_pending"])
        .limit(1);

      if (openDisputes && openDisputes.length > 0) {
        return NextResponse.json(
          { error: "Retention Lock: Active dispute case requires preserving submitted documents until resolved." },
          { status: 409 }
        );
      }

      await admin
        .from("student_documents" as never)
        .delete()
        .eq("id", body.documentId)
        .eq("student_id", actor.user.id);

      return NextResponse.json({ success: true, deletedId: body.documentId });
    }

    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process privacy action." },
      { status: 500 }
    );
  }
}
