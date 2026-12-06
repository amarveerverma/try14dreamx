import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTS = new Set(["pdf", "doc", "docx"]);

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const { data: sp, error: spErr } = await auth.supabase
      .from("student_profiles")
      .select("resume_url, resume_file_name")
      .eq("id", auth.user.id)
      .maybeSingle();

    if (spErr) {
      return NextResponse.json({ error: spErr.message }, { status: 400 });
    }

    if (!sp?.resume_url) {
      return NextResponse.json({
        success: true,
        resumeUrl: null,
        resumeFileName: null,
        signedUrl: null,
      });
    }

    const rawUrl = sp.resume_url;
    if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
      return NextResponse.json({
        success: true,
        resumeUrl: rawUrl,
        resumeFileName: sp.resume_file_name,
        signedUrl: rawUrl,
      });
    }

    const bucket = process.env.SUPABASE_STORAGE_BUCKET_RESUMES || "resumes";
    const cleanPath = rawUrl.replace(/^storage:\/\/resumes\//, "");

    const { data: signed, error: signErr } = await auth.supabase.storage
      .from(bucket)
      .createSignedUrl(cleanPath, 300);

    if (signErr || !signed?.signedUrl) {
      return NextResponse.json(
        {
          error: signErr?.message || "Failed to generate signed URL for resume.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      resumeUrl: rawUrl,
      resumeFileName: sp.resume_file_name,
      signedUrl: signed.signedUrl,
      expiresInSeconds: 300,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to inspect resume." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Please attach a valid PDF, DOC, or DOCX file (up to 5 MB)." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Resume file size exceeds 5 MB limit." },
        { status: 400 }
      );
    }

    const origName = file.name || "resume.pdf";
    const ext = origName.split(".").pop()?.toLowerCase() || "pdf";
    if (!ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        { error: "Only PDF, DOC, or DOCX resume files are supported." },
        { status: 400 }
      );
    }

    const bucket = process.env.SUPABASE_STORAGE_BUCKET_RESUMES || "resumes";
    const safeName = origName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
    const objectPath = `${auth.user.id}/resume-${Date.now()}-${safeName}`;
    const bytes = await file.arrayBuffer();

    const { error: uploadErr } = await auth.supabase.storage
      .from(bucket)
      .upload(objectPath, bytes, {
        contentType: file.type || "application/pdf",
        upsert: true,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: uploadErr.message || "Failed to upload resume to secure storage." },
        { status: 400 }
      );
    }

    const storedRef = `storage://${bucket}/${objectPath}`;

    const { error: upsertErr } = await auth.supabase
      .from("student_profiles")
      .upsert(
        {
          id: auth.user.id,
          resume_url: storedRef,
          resume_file_name: origName,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

    if (upsertErr) {
      return NextResponse.json({ error: upsertErr.message }, { status: 400 });
    }

    const { data: signed } = await auth.supabase.storage
      .from(bucket)
      .createSignedUrl(objectPath, 300);

    return NextResponse.json({
      success: true,
      resumeUrl: storedRef,
      resumeFileName: origName,
      signedUrl: signed?.signedUrl || null,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload resume." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const { error: updateErr } = await auth.supabase
      .from("student_profiles")
      .upsert(
        {
          id: auth.user.id,
          resume_url: null,
          resume_file_name: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to clear resume." },
      { status: 500 }
    );
  }
}
