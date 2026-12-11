import { NextRequest, NextResponse } from "next/server";
import { requireAdminActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";
import type { Json } from "@/lib/supabase/types";

export async function GET(request: NextRequest) {
  const actor = await requireAdminActor(request);
  if (!actor.ok) return actor.response;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("services")
      .select("*")
      .order("code", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ services: data || [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load services catalogue." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const actor = await requireAdminActor(request);
  if (!actor.ok) return actor.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      code?: string;
      title?: string;
      listPaise?: number;
      durationMinutes?: number;
      isActive?: boolean;
      reason?: string;
    };

    const code = String(body.code || "").trim().toUpperCase();
    const reason = String(body.reason || "CATALOGUE_CMS_UPDATE").trim();
    if (!code) {
      return NextResponse.json({ error: "Service SKU code is required." }, { status: 400 });
    }

    const patch: Record<string, unknown> = {};
    if (body.title !== undefined) patch.title = String(body.title).trim();
    if (body.listPaise !== undefined) patch.list_paise = Math.max(0, Math.round(Number(body.listPaise)));
    if (body.durationMinutes !== undefined)
      patch.duration_minutes = Math.max(0, Math.round(Number(body.durationMinutes)));
    if (body.isActive !== undefined) patch.is_active = Boolean(body.isActive);

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("services")
      .update(patch as never)
      .eq("code", code as never)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await admin.from("audit_logs").insert({
      actor_id: actor.user.id,
      action: "ADMIN_SERVICE_CMS_UPDATE",
      target_type: "service",
      target_id: code,
      reason_code: reason.toUpperCase().slice(0, 64),
      metadata: { patch: patch as Json, reason, actor_role: "admin" } as Json,
    });

    return NextResponse.json({ success: true, service: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update service." },
      { status: 500 }
    );
  }
}
