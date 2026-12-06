import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const { data, error } = await auth.supabase
      .from("notifications")
      .select("id, title, body, type, read, created_at")
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      notifications: data ?? [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch notifications." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = (await request.json().catch(() => ({}))) as {
      notificationId?: string;
      markAllRead?: boolean;
    };

    let query = auth.supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", auth.user.id);

    if (!body.markAllRead && body.notificationId) {
      query = query.eq("id", body.notificationId);
    }

    const { error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to mark notification read." },
      { status: 500 }
    );
  }
}
