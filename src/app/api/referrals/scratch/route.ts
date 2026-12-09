import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => ({}));
    const rewardId = String(body?.rewardId || "").trim();
    if (!rewardId) {
      return NextResponse.json({ error: "rewardId is required." }, { status: 400 });
    }

    const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : auth.supabase;
    const { data, error } = await db.rpc(
      "scratch_referral_reward" as never,
      {
        p_reward_id: rewardId,
        p_user_id: auth.user.id,
      } as never
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, ...(data as Record<string, unknown>) });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not reveal scratch card." },
      { status: 500 }
    );
  }
}
