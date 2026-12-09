-- Fix evaluate_user_achievements column references against actual mentor_profiles (advancement_status) & readiness_assessments (overall_score >= 80)

CREATE OR REPLACE FUNCTION public.evaluate_user_achievements(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_mp public.mentor_profiles%ROWTYPE;
  v_completed_mentor INTEGER := 0;
  v_sla_reports INTEGER := 0;
  v_mentor_referrals INTEGER := 0;
  v_completed_student INTEGER := 0;
  v_student_referrals INTEGER := 0;
  v_readiness_avg NUMERIC := 0;
  v_unlocked TEXT[] := ARRAY[]::TEXT[];
  v_total_xp INTEGER := 0;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;
  IF v_profile.id IS NULL THEN
    RETURN jsonb_build_object('total_xp', 0, 'unlocked_badges', '[]'::jsonb);
  END IF;

  IF v_profile.role = 'mentor' THEN
    SELECT * INTO v_mp FROM public.mentor_profiles WHERE id = p_user_id;
    SELECT COUNT(*) INTO v_completed_mentor FROM public.bookings WHERE mentor_id = p_user_id AND status = 'completed';
    SELECT COUNT(*) INTO v_sla_reports FROM public.session_reports WHERE mentor_id = p_user_id AND report_status = 'submitted' AND COALESCE(is_late, false) = false;
    SELECT COUNT(*) INTO v_mentor_referrals FROM public.referral_reward_ledger WHERE beneficiary_user_id = p_user_id AND reward_type = 'mentor_commission_inr' AND status IN ('unlocked', 'paid_out');

    IF v_completed_mentor >= 1 THEN
      INSERT INTO public.user_achievement_unlocks (user_id, badge_code) VALUES (p_user_id, 'M_FIRST_SPARK') ON CONFLICT DO NOTHING;
    END IF;
    IF v_sla_reports >= 5 THEN
      INSERT INTO public.user_achievement_unlocks (user_id, badge_code) VALUES (p_user_id, 'M_SLA_GUARDIAN') ON CONFLICT DO NOTHING;
    END IF;
    IF v_mp.id IS NOT NULL AND COALESCE(v_mp.reviews_count, 0) >= 5 AND COALESCE(v_mp.rating, 0) >= 4.7 THEN
      INSERT INTO public.user_achievement_unlocks (user_id, badge_code) VALUES (p_user_id, 'M_CROWD_FAV') ON CONFLICT DO NOTHING;
    END IF;
    IF v_completed_mentor >= 10 THEN
      INSERT INTO public.user_achievement_unlocks (user_id, badge_code) VALUES (p_user_id, 'M_RISING_GUIDE') ON CONFLICT DO NOTHING;
    END IF;
    IF v_mp.id IS NOT NULL AND (v_mp.advancement_status IN ('approved', 'partially_approved') OR (v_completed_mentor >= 25 AND COALESCE(v_mp.rating, 0) >= 4.5)) THEN
      INSERT INTO public.user_achievement_unlocks (user_id, badge_code) VALUES (p_user_id, 'M_LEVEL2_MASTER') ON CONFLICT DO NOTHING;
    END IF;
    IF v_mentor_referrals >= 3 THEN
      INSERT INTO public.user_achievement_unlocks (user_id, badge_code) VALUES (p_user_id, 'M_GROWTH_CATALYST') ON CONFLICT DO NOTHING;
    END IF;
  ELSE
    SELECT COUNT(*) INTO v_completed_student FROM public.bookings WHERE student_id = p_user_id AND status = 'completed';
    SELECT COUNT(*) INTO v_student_referrals FROM public.referral_reward_ledger WHERE beneficiary_user_id = p_user_id AND reward_type = 'student_wallet_credit' AND commission_kind = 'student_scratch' AND status IN ('unlocked', 'paid_out');
    SELECT COALESCE(MAX(overall_score), 0) INTO v_readiness_avg FROM public.readiness_assessments WHERE user_id = p_user_id AND overall_score IS NOT NULL;

    IF v_profile.onboarding_completed AND v_completed_student >= 1 THEN
      INSERT INTO public.user_achievement_unlocks (user_id, badge_code) VALUES (p_user_id, 'S_DAY_ONE') ON CONFLICT DO NOTHING;
    END IF;
    IF v_completed_student >= 3 THEN
      INSERT INTO public.user_achievement_unlocks (user_id, badge_code) VALUES (p_user_id, 'S_STREAK_3') ON CONFLICT DO NOTHING;
    END IF;
    IF v_readiness_avg >= 80 THEN
      INSERT INTO public.user_achievement_unlocks (user_id, badge_code) VALUES (p_user_id, 'S_READINESS_PRO') ON CONFLICT DO NOTHING;
    END IF;
    IF v_student_referrals >= 1 THEN
      INSERT INTO public.user_achievement_unlocks (user_id, badge_code) VALUES (p_user_id, 'S_FIRST_REFERRAL') ON CONFLICT DO NOTHING;
    END IF;
    IF v_student_referrals >= 5 THEN
      INSERT INTO public.user_achievement_unlocks (user_id, badge_code) VALUES (p_user_id, 'S_CAMPUS_AMBASSADOR') ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  SELECT COALESCE(SUM(ab.xp_points), 0) INTO v_total_xp
  FROM public.user_achievement_unlocks uau
  JOIN public.achievement_badges ab ON ab.code = uau.badge_code
  WHERE uau.user_id = p_user_id;

  UPDATE public.profiles SET achievement_points = v_total_xp WHERE id = p_user_id;

  SELECT ARRAY_AGG(badge_code) INTO v_unlocked
  FROM public.user_achievement_unlocks
  WHERE user_id = p_user_id;

  RETURN jsonb_build_object(
    'total_xp', v_total_xp,
    'unlocked_badges', COALESCE(to_jsonb(v_unlocked), '[]'::jsonb)
  );
END;
$$;
