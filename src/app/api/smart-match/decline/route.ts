import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: false });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const dispatchId = body?.dispatchId ? String(body.dispatchId) : null;
    const requestId = body?.requestId ? String(body.requestId) : null;

    if (!dispatchId && !requestId) {
      return NextResponse.json(
        { error: "dispatchId or requestId is required to decline an offer." },
        { status: 400 }
      );
    }

    let query = auth.supabase
      .from("smart_match_dispatches")
      .update({
        status: "declined",
        responded_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("mentor_id", auth.user.id);

    if (dispatchId) {
      query = query.eq("id", dispatchId);
    } else if (requestId) {
      query = query.eq("request_id", requestId);
    }

    const { error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, status: "declined" });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to decline offer." },
      { status: 500 }
    );
  }
}
