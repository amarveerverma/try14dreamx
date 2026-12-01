import { NextRequest, NextResponse } from "next/server";
import { requireMentorActor } from "@/lib/auth/server-guard";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireMentorActor(request, { allowSuspended: true });
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const appealText = String(body?.appealText || "").trim();

    if (appealText.length < 20) {
      return NextResponse.json(
        { error: "Please provide at least 20 characters explaining your standing appeal." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.supabase
      .from("mentor_account_actions")
      .insert({
        mentor_id: auth.user.id,
        actor_id: auth.user.id,
        action_type: "appeal_submitted",
        previous_status: auth.profile.account_status,
        new_status: "under_review",
        reason: "Mentor submitted standing reinstatement appeal.",
        appeal_text: appealText,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      appeal: data,
      message: "Standing appeal logged for Trust Desk review.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit standing appeal." },
      { status: 500 }
    );
  }
}
