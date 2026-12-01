import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";
import { VERIFICATION_DOCUMENT_CONFIG } from "@/config/qualification";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const [{ data: docs, error: docsErr }, { data: events }] = await Promise.all([
      auth.supabase
        .from("mentor_verification_documents")
        .select(
          "id, document_category, document_type, storage_bucket, storage_path, original_file_name, mime_type, file_size_bytes, sha256_hash, masked_identifier, status, reviewer_notes, reviewed_at, uploaded_at"
        )
        .eq("mentor_id", auth.user.id)
        .order("uploaded_at", { ascending: false }),
      auth.supabase
        .from("mentor_verification_events")
        .select(
          "id, actor_role, event_type, previous_status, new_status, notes, metadata, created_at"
        )
        .eq("mentor_id", auth.user.id)
        .eq("is_internal", false)
        .order("created_at", { ascending: false }),
    ]);

    if (docsErr) {
      return NextResponse.json({ error: docsErr.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      documents: docs || [],
      events: events || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load verification documents." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const formData = await request.formData();
    const file = formData.get("file");
    const documentCategory = String(formData.get("documentCategory") || "work_proof");
    const documentType = String(formData.get("documentType") || "employment_proof");
    const maskedIdentifier = formData.get("maskedIdentifier")
      ? String(formData.get("maskedIdentifier")).trim()
      : null;

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Verification file is required." },
        { status: 400 }
      );
    }

    if (
      !["work_proof", "government_id", "degree", "supporting"].includes(
        documentCategory
      )
    ) {
      return NextResponse.json(
        { error: "Invalid documentCategory." },
        { status: 400 }
      );
    }

    if (
      !VERIFICATION_DOCUMENT_CONFIG.allowedMimeTypes.includes(
        file.type as (typeof VERIFICATION_DOCUMENT_CONFIG.allowedMimeTypes)[number]
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Upload a redacted PDF, JPG, or PNG file.",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > VERIFICATION_DOCUMENT_CONFIG.maxFileSizeBytes) {
      return NextResponse.json(
        { error: "File exceeds maximum allowed size of 10 MB." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const sha256Hash = crypto.createHash("sha256").update(buffer).digest("hex");

    const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${auth.user.id}/${documentCategory}/${Date.now()}-${sanitizedName}`;
    const bucket = VERIFICATION_DOCUMENT_CONFIG.bucketName;

    const { error: uploadError } = await auth.supabase.storage
      .from(bucket)
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadError.message}` },
        { status: 400 }
      );
    }

    const { data: docRecord, error: insertError } = await auth.supabase
      .from("mentor_verification_documents")
      .insert({
        mentor_id: auth.user.id,
        document_category: documentCategory,
        document_type: documentType,
        storage_bucket: bucket,
        storage_path: storagePath,
        original_file_name: file.name,
        mime_type: file.type,
        file_size_bytes: file.size,
        sha256_hash: sha256Hash,
        masked_identifier: maskedIdentifier,
        status: "uploaded",
      })
      .select(
        "id, document_category, document_type, storage_bucket, storage_path, original_file_name, mime_type, file_size_bytes, sha256_hash, masked_identifier, status, uploaded_at"
      )
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 400 });
    }

    await auth.supabase.from("mentor_verification_events").insert({
      mentor_id: auth.user.id,
      actor_id: auth.user.id,
      actor_role: "mentor",
      event_type: "document_uploaded",
      new_status: "uploaded",
      notes: `Uploaded ${documentCategory} document (${file.name}).`,
      is_internal: false,
      metadata: {
        document_id: docRecord.id,
        mime_type: file.type,
        size_bytes: file.size,
      },
    });

    return NextResponse.json({
      success: true,
      document: docRecord,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload document." },
      { status: 500 }
    );
  }
}
