import { NextRequest, NextResponse } from "next/server";
import { requireAdminActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminActor(req);
    if (!auth.ok) return auth.response;

    // Optional fine-grained subrole check when configured on caller profile
    if (
      auth.profile.admin_subrole &&
      auth.profile.admin_subrole !== "super_admin"
    ) {
      return NextResponse.json(
        { error: "Forbidden: super_admin privilege required to alter roles." },
        { status: 403 }
      );
    }

    const { targetUserId, newRole } = await req.json();
    if (!targetUserId || !["student", "mentor", "admin"].includes(newRole)) {
      return NextResponse.json({ error: "Invalid parameters." }, { status: 400 });
    }

    const adminDb = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createAdminClient()
      : auth.supabase;

    const { error: updateError } = await adminDb
      .from("profiles")
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq("id", targetUserId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    await adminDb.from("audit_logs").insert({
      actor_id: auth.user.id,
      action: "USER_ROLE_CHANGED",
      target_type: "profile",
      target_id: targetUserId,
      reason_code: "ADMIN_CONSOLE_ACTION",
      metadata: {
        new_role: newRole,
        changed_by: auth.profile.email,
      },
    });

    return NextResponse.json({ success: true, updatedRole: newRole });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
