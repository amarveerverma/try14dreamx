import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedActor } from "@/lib/auth/server-guard";
import { createAdminClient } from "@/lib/supabase/service-role";
import { BADGE_CATALOG } from "@/config/referrals";

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedActor(request);
    if (!auth.ok) return auth.response;

    const userId = auth.user.id;
    const role = auth.profile.role;
    const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : auth.supabase;

    // 1. Evaluate badges & sync wallet cleanly
    await db.rpc("evaluate_user_achievements" as never, { p_user_id: userId } as never);

    let walletBalancePaise = 0;
    let comebackJustGranted = false;
    if (role === "student") {
      const { data: syncedBal } = await db.rpc(
        "sync_student_wallet_balance" as never,
        { p_user_id: userId } as never
      );
      walletBalancePaise = Number(syncedBal || 0);

      const { data: comebackRes } = await db.rpc(
        "grant_inactivity_comeback_credit" as never,
        { p_user_id: userId } as never
      );
      const cb = (comebackRes || {}) as { granted?: boolean; wallet_balance_paise?: number };
      if (cb.granted) {
        comebackJustGranted = true;
        walletBalancePaise = Number(cb.wallet_balance_paise ?? walletBalancePaise);
      }
    }

    // 2. Ensure / fetch referral code (mentors require approved & active standing)
    let referralCode: Record<string, unknown> | null = null;
    let eligibleForReferralLink = true;
    let lockReason: string | null = null;

    const { data: codeRow, error: codeErr } = await db.rpc(
      "ensure_my_referral_code" as never,
      { p_user_id: userId } as never
    );

    if (codeErr) {
      eligibleForReferralLink = false;
      lockReason = codeErr.message.replace(/^MENTOR_VERIFICATION_REQUIRED:\s*/i, "");
    } else if (codeRow) {
      referralCode = codeRow as Record<string, unknown>;
    }

    // 3. Load attributions, rewards, wallet ledger, unlocked badges, and XP
    const [attrRes, rewardsRes, walletRes, unlocksRes, profileRes] = await Promise.all([
      db
        .from("referral_attributions" as never)
        .select("id, status, welcome_discount_paise, attributed_at, expires_at")
        .eq("referrer_user_id", userId)
        .order("attributed_at", { ascending: false }),
      db
        .from("referral_reward_ledger" as never)
        .select("*")
        .eq("beneficiary_user_id", userId)
        .order("created_at", { ascending: false }),
      role === "student"
        ? db
            .from("student_wallet_ledger" as never)
            .select("*")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(40)
        : Promise.resolve({ data: [] }),
      db
        .from("user_achievement_unlocks" as never)
        .select("badge_code, unlocked_at")
        .eq("user_id", userId),
      db
        .from("profiles")
        .select("achievement_points, wallet_balance_paise")
        .eq("id", userId)
        .single(),
    ]);

    const attributions = (attrRes.data || []) as Array<Record<string, unknown>>;
    const rewards = (rewardsRes.data || []) as Array<Record<string, unknown>>;
    const walletLedger = (walletRes.data || []) as Array<Record<string, unknown>>;
    const unlocks = (unlocksRes.data || []) as Array<{ badge_code: string; unlocked_at: string }>;
    const profileExt = (profileRes.data || {}) as Record<string, unknown>;

    const unlockMap = new Map(unlocks.map((u) => [u.badge_code, u.unlocked_at]));
    const badges = BADGE_CATALOG.filter((b) => b.role === role).map((b) => ({
      ...b,
      unlocked: unlockMap.has(b.code),
      unlockedAt: unlockMap.get(b.code) || null,
    }));

    const clicksCount = Number(referralCode?.clicks_count || 0);
    const signupsCount = attributions.length;
    const pendingRewards = rewards.filter((r) => r.status === "pending_completion");
    const unlockedRewards = rewards.filter(
      (r) => r.status === "unlocked" || r.status === "paid_out"
    );

    const pendingAmountPaise = pendingRewards.reduce(
      (acc, r) => acc + Number(r.amount_paise || 0),
      0
    );
    const unlockedAmountPaise = unlockedRewards.reduce(
      (acc, r) => acc + Number(r.amount_paise || 0),
      0
    );
    const unscratchedCards = unlockedRewards.filter(
      (r) => r.reward_type === "student_wallet_credit" && !r.is_scratched
    );

    const origin = request.nextUrl.origin;
    const codeStr = referralCode?.code ? String(referralCode.code) : null;

    return NextResponse.json({
      success: true,
      role,
      eligibleForReferralLink,
      lockReason,
      referralCode: codeStr,
      shareUrl: codeStr ? `${origin}/r/${encodeURIComponent(codeStr)}` : null,
      posterBaseUrl: codeStr ? `${origin}/api/referrals/poster/${encodeURIComponent(codeStr)}` : null,
      totalXp: Number(profileExt.achievement_points || 0),
      walletBalancePaise: Number(profileExt.wallet_balance_paise ?? walletBalancePaise ?? 0),
      comebackJustGranted,
      stats: {
        clicksCount,
        signupsCount,
        pendingCount: pendingRewards.length,
        qualifiedCount: unlockedRewards.filter((r) => r.commission_kind !== "ambassador_milestone").length,
        pendingAmountPaise,
        unlockedAmountPaise,
        unscratchedCount: unscratchedCards.length,
      },
      badges,
      rewards,
      unscratchedCards,
      attributions,
      walletLedger,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load referral stats." },
      { status: 500 }
    );
  }
}
