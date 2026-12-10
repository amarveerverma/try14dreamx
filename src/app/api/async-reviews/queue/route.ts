import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";
import { runPrivacySafetyScan } from "@/lib/ai/career-engine-ai";

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const { data, error } = await auth.supabase
      .from("async_reviews" as never)
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const rows = (data || []) as Array<Record<string, unknown>>;
    const bookingIds = Array.from(
      new Set(rows.map((r) => String(r.booking_id || "")).filter(Boolean))
    );

    const admin = createAdminClient();
    const { data: bookingMetaRows } =
      bookingIds.length > 0
        ? await admin
            .from("bookings")
            .select("*")
            .in("id", bookingIds)
        : { data: [] };

    const metaMap = new Map<string, Record<string, unknown>>(
      ((bookingMetaRows || []) as unknown as Array<Record<string, unknown>>).map((b) => [
        String(b.id),
        b,
      ])
    );

    const sanitized = await Promise.all(
      rows.map(async (r) => {
        const bMeta = metaMap.get(String(r.booking_id || ""));
        const isAnon = Boolean(bMeta?.is_anonymous_mode);
        if (!isAnon || auth.user.id === r.student_id || auth.profile.role === "admin") {
          return {
            ...r,
            is_anonymous_mode: isAnon,
            candidate_alias: (bMeta?.candidate_alias as string | null) || null,
          };
        }

        const safeNote = r.student_note
          ? (await runPrivacySafetyScan(String(r.student_note))).redactedText
          : null;
        return {
          ...r,
          is_anonymous_mode: true,
          candidate_alias:
            (bMeta?.candidate_alias as string | null) ||
            `Candidate #${String(r.booking_id || "").slice(0, 4).toUpperCase()}`,
          student_note: safeNote,
          student_video_link: null,
          artifact_urls: [],
        };
      })
    );

    return NextResponse.json({
      success: true,
      reviews: sanitized,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load async review queue." },
      { status: 500 }
    );
  }
}
