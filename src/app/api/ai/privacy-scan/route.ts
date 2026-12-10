import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { runPrivacySafetyScan } from "@/lib/ai/career-engine-ai";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(request: NextRequest) {
  const actor = await getAuthenticatedActor(request);
  if (!actor.ok) return actor.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      text?: string;
      saveRedactedCopy?: boolean;
      bookingId?: string;
      title?: string;
    };

    const text = String(body.text || "").trim();
    if (!text) {
      return NextResponse.json(
        { error: "text payload is required for privacy scanning." },
        { status: 400 }
      );
    }

    const scan = await runPrivacySafetyScan(text);
    let redactedResumePath: string | null = null;

    if (body.saveRedactedCopy) {
      const admin = createAdminClient();
      const bucket = process.env.SUPABASE_STORAGE_BUCKET_RESUMES || "resumes";
      const fileName = `redacted_${actor.user.id}_${Date.now()}.txt`;
      const storagePath = `redacted/${actor.user.id}/${fileName}`;

      const { error: upErr } = await admin.storage
        .from(bucket)
        .upload(storagePath, Buffer.from(scan.redactedText, "utf-8"), {
          contentType: "text/plain; charset=utf-8",
          upsert: true,
        });

      if (!upErr) {
        redactedResumePath = `storage://${bucket}/${storagePath}`;
        await admin.from("student_documents" as never).insert({
          student_id: actor.user.id,
          doc_type: "redacted_resume",
          title: body.title || "PII-Redacted Resume Summary",
          storage_path: redactedResumePath,
          retention_expires_at: new Date(Date.now() + 180 * 86400 * 1000).toISOString(),
        } as never);

        if (body.bookingId) {
          await admin
            .from("bookings")
            .update({ redacted_resume_path: redactedResumePath } as never)
            .eq("id", body.bookingId)
            .eq("student_id", actor.user.id);
        }
      }
    }

    return NextResponse.json({
      success: true,
      hasSensitivePii: scan.hasSensitivePii,
      findings: scan.findings,
      redactedText: scan.redactedText,
      redactedResumePath,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run AI privacy safety scan." },
      { status: 500 }
    );
  }
}
