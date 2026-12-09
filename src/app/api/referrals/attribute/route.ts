import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => ({}));
    const cookieCode = request.cookies.get("dx_ref")?.value || "";
    const code = String(body?.code || cookieCode || "").trim().toUpperCase();

    if (!code) {
      return NextResponse.json({ attributed: false, reason: "NO_CODE" });
    }

    const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : auth.supabase;
    const { data, error } = await db.rpc(
      "attribute_user_referral" as never,
      {
        p_referred_user_id: auth.user.id,
        p_code: code,
      } as never
    );

    if (error) {
      return NextResponse.json({ attributed: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json(data || { attributed: false });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to attribute referral." },
      { status: 500 }
    );
  }
}
