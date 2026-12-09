-- DreamX Referral, Weighted Scratch Card (₹10-₹100), Comeback Credit, Achievement Badges, Wallet & Admin Coupons

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS wallet_balance_paise BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS achievement_points INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ DEFAULT timezone('utc', now());

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS coupon_code TEXT,
  ADD COLUMN IF NOT EXISTS coupon_discount_paise BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS wallet_used_paise BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS referral_discount_paise BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS referral_attribution_id UUID;

CREATE TABLE IF NOT EXISTS public.referral_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  owner_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  owner_role public.user_role NOT NULL,
  link_type TEXT NOT NULL CHECK (link_type IN ('mentor_direct', 'student_general')),
  target_mentor_id UUID REFERENCES public.mentor_profiles(id) ON DELETE SET NULL,
  clicks_count BIGINT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT unique_owner_link_type UNIQUE (owner_user_id, link_type)
);

CREATE TABLE IF NOT EXISTS public.referral_attributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_code_id UUID NOT NULL REFERENCES public.referral_codes(id) ON DELETE CASCADE,
  referrer_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  welcome_discount_paise BIGINT NOT NULL DEFAULT 1500,
  attributed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc', now()) + INTERVAL '30 days'),
  status TEXT NOT NULL DEFAULT 'signed_up' CHECK (status IN ('signed_up', 'booked_pending', 'qualified', 'voided')),
  fraud_reason TEXT,
  CONSTRAINT no_self_referral CHECK (referrer_user_id <> referred_user_id)
);

CREATE TABLE IF NOT EXISTS public.referral_reward_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attribution_id UUID REFERENCES public.referral_attributions(id) ON DELETE SET NULL,
  booking_id UUID UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  beneficiary_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  beneficiary_role public.user_role NOT NULL,
  commission_kind TEXT NOT NULL CHECK (commission_kind IN ('mentor_direct_5pct', 'mentor_cross_2_5pct', 'student_scratch', 'ambassador_milestone')),
  reward_type TEXT NOT NULL CHECK (reward_type IN ('mentor_commission_inr', 'student_wallet_credit')),
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  is_scratched BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'pending_completion' CHECK (status IN ('pending_completion', 'unlocked', 'paid_out', 'voided_refund')),
  settlement_id UUID REFERENCES public.mentor_settlements(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  unlocked_at TIMESTAMPTZ,
  scratched_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.student_wallet_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL CHECK (entry_type IN (
    'referral_scratch_unlock',
    'ambassador_bonus',
    'inactivity_comeback_drop',
    'booking_checkout_redemption',
    'membership_checkout_redemption',
    'refund_reversal',
    'expired_reclaim'
  )),
  amount_paise BIGINT NOT NULL,
  remaining_paise BIGINT NOT NULL DEFAULT 0,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  reward_id UUID REFERENCES public.referral_reward_ledger(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  is_expired BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.promo_coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('flat_paise', 'percent_capped')),
  discount_value BIGINT NOT NULL CHECK (discount_value > 0),
  max_discount_paise BIGINT CHECK (max_discount_paise IS NULL OR max_discount_paise >= 0),
  min_order_paise BIGINT NOT NULL DEFAULT 49900 CHECK (min_order_paise >= 0),
  eligible_services TEXT[] NOT NULL DEFAULT ARRAY['ALL']::TEXT[],
  max_uses_total INTEGER CHECK (max_uses_total IS NULL OR max_uses_total > 0),
  current_uses INTEGER NOT NULL DEFAULT 0,
  max_uses_per_user INTEGER NOT NULL DEFAULT 1 CHECK (max_uses_per_user > 0),
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.promo_coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.promo_coupons(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking_id UUID UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  discount_paise BIGINT NOT NULL CHECK (discount_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.achievement_badges (
  code TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('mentor', 'student')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  xp_points INTEGER NOT NULL DEFAULT 100,
  perk_label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.user_achievement_unlocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge_code TEXT NOT NULL REFERENCES public.achievement_badges(code) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT unique_user_badge UNIQUE (user_id, badge_code)
);

CREATE INDEX IF NOT EXISTS idx_referral_codes_code ON public.referral_codes(code);
CREATE INDEX IF NOT EXISTS idx_referral_attributions_referrer ON public.referral_attributions(referrer_user_id);
CREATE INDEX IF NOT EXISTS idx_referral_reward_beneficiary ON public.referral_reward_ledger(beneficiary_user_id, status);
CREATE INDEX IF NOT EXISTS idx_student_wallet_user ON public.student_wallet_ledger(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_promo_coupons_code ON public.promo_coupons(UPPER(code));
CREATE INDEX IF NOT EXISTS idx_user_achievement_user ON public.user_achievement_unlocks(user_id);

-- Seed canonical achievement badges cleanly
INSERT INTO public.achievement_badges (code, role, title, description, xp_points, perk_label, sort_order) VALUES
  ('M_FIRST_SPARK', 'mentor', 'First Spark', 'Completed your 1st verified 1:1 mentorship session.', 100, 'Unlocks Founding Mentor Story Poster', 10),
  ('M_SLA_GUARDIAN', 'mentor', 'SLA Guardian', 'Delivered 5+ structured session reports on time within 48h.', 250, 'On-Time SLA Spotlight Card', 20),
  ('M_CROWD_FAV', 'mentor', 'Crowd Favorite', 'Earned 5+ verified reviews with >= 4.7 rating.', 300, 'Featured 5-Star Testimonial Card', 30),
  ('M_RISING_GUIDE', 'mentor', 'Rising Guide', 'Completed 10+ verified sessions on DreamX.', 500, 'Top-10 Milestone Card + Boost', 40),
  ('M_LEVEL2_MASTER', 'mentor', 'DreamX Level 2', 'Unlocked Level-2 Advanced status (25+ sessions & 4.5+).', 1200, 'Gold Level-2 Poster + Custom Pricing', 50),
  ('M_GROWTH_CATALYST', 'mentor', 'Growth Catalyst', 'Referred 3+ completed bookings via your referral link.', 400, '+5% Direct / +2.5% Cross Commission Unlocked', 60),
  ('S_DAY_ONE', 'student', 'Day One Builder', 'Completed onboarding and finished your 1st mentor session.', 100, 'Shareable Career Journey Card', 110),
  ('S_STREAK_3', 'student', 'Consistency Streak', 'Completed 3+ verified 1:1 mentorship sessions.', 300, 'Career Momentum Badge', 120),
  ('S_READINESS_PRO', 'student', 'Readiness Certified', 'Achieved >= 4.0/5 verified 8D Career Readiness rating.', 400, '8D Readiness Spotify Scorecard', 130),
  ('S_FIRST_REFERRAL', 'student', 'DreamX Connector', '1st referred friend completed a DreamX session.', 250, 'Unlocks ₹10-₹100 Scratch Card', 140),
  ('S_CAMPUS_AMBASSADOR', 'student', 'DreamX Ambassador', '5+ referred friends completed verified DreamX sessions.', 1000, '₹599 Session Voucher Credit', 150)
ON CONFLICT (code) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  xp_points = EXCLUDED.xp_points,
  perk_label = EXCLUDED.perk_label,
  sort_order = EXCLUDED.sort_order;

-- Enable strict RLS across all new tables
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_attributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_reward_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_wallet_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievement_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievement_unlocks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.referral_codes FROM anon;
REVOKE ALL ON public.referral_attributions FROM anon;
REVOKE ALL ON public.referral_reward_ledger FROM anon;
REVOKE ALL ON public.student_wallet_ledger FROM anon;
REVOKE ALL ON public.promo_coupons FROM anon;
REVOKE ALL ON public.promo_coupon_redemptions FROM anon;
REVOKE ALL ON public.achievement_badges FROM anon;
REVOKE ALL ON public.user_achievement_unlocks FROM anon;

GRANT SELECT ON public.referral_codes TO authenticated;
GRANT SELECT ON public.referral_attributions TO authenticated;
GRANT SELECT ON public.referral_reward_ledger TO authenticated;
GRANT SELECT ON public.student_wallet_ledger TO authenticated;
GRANT SELECT ON public.promo_coupons TO authenticated;
GRANT SELECT ON public.promo_coupon_redemptions TO authenticated;
GRANT SELECT ON public.achievement_badges TO authenticated;
GRANT SELECT ON public.user_achievement_unlocks TO authenticated;

CREATE POLICY "View own referral codes" ON public.referral_codes FOR SELECT TO authenticated
  USING (owner_user_id = (SELECT auth.uid()) OR public.is_admin_user());

CREATE POLICY "View own referral attributions" ON public.referral_attributions FOR SELECT TO authenticated
  USING (referrer_user_id = (SELECT auth.uid()) OR referred_user_id = (SELECT auth.uid()) OR public.is_admin_user());

CREATE POLICY "View own referral rewards" ON public.referral_reward_ledger FOR SELECT TO authenticated
  USING (beneficiary_user_id = (SELECT auth.uid()) OR public.is_admin_user());

CREATE POLICY "View own wallet ledger" ON public.student_wallet_ledger FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin_user());

CREATE POLICY "Read active coupons or admin" ON public.promo_coupons FOR SELECT TO authenticated
  USING (is_active = true OR public.is_admin_user());

CREATE POLICY "Read own coupon redemptions" ON public.promo_coupon_redemptions FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin_user());

CREATE POLICY "Read master badge catalog" ON public.achievement_badges FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "View own unlocked badges" ON public.user_achievement_unlocks FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin_user());

-- Helper: Weighted Server-Side Scratch Roll (25% -> ₹10, 35% -> ₹15, 30% -> ₹25, 8% -> ₹50, 2% -> ₹100; avg ₹21.25)
CREATE OR REPLACE FUNCTION public.roll_weighted_scratch_paise()
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_roll INTEGER := floor(random() * 100)::INTEGER; -- 0..99
BEGIN
  IF v_roll < 25 THEN RETURN 1000;
  ELSIF v_roll < 60 THEN RETURN 1500;
  ELSIF v_roll < 90 THEN RETURN 2500;
  ELSIF v_roll < 98 THEN RETURN 5000;
  ELSE RETURN 10000;
  END IF;
END;
$$;

-- Helper: Ensure caller has an authoritative referral code (Verified + Active Standing required for Mentors)
CREATE OR REPLACE FUNCTION public.ensure_my_referral_code(p_user_id UUID DEFAULT auth.uid())
RETURNS public.referral_codes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_mp public.mentor_profiles%ROWTYPE;
  v_existing public.referral_codes%ROWTYPE;
  v_link_type TEXT;
  v_base TEXT;
  v_candidate TEXT;
  v_suffix INTEGER := 0;
  v_created public.referral_codes%ROWTYPE;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;
  IF v_profile.id IS NULL THEN
    RAISE EXCEPTION 'Profile not found.';
  END IF;

  IF v_profile.role = 'mentor' THEN
    SELECT * INTO v_mp FROM public.mentor_profiles WHERE id = p_user_id;
    IF v_mp.id IS NULL OR v_mp.verification_status != 'approved' OR v_mp.account_status != 'active' THEN
      RAISE EXCEPTION 'MENTOR_VERIFICATION_REQUIRED: Only verified active mentors (including Level-2 Advanced mentors) can generate referral links.';
    END IF;
    v_link_type := 'mentor_direct';
  ELSE
    v_link_type := 'student_general';
  END IF;

  SELECT * INTO v_existing
  FROM public.referral_codes
  WHERE owner_user_id = p_user_id AND link_type = v_link_type
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    RETURN v_existing;
  END IF;

  v_base := UPPER(REGEXP_REPLACE(COALESCE(NULLIF(v_mp.slug, ''), split_part(COALESCE(v_profile.full_name, 'USER'), ' ', 1)), '[^A-Za-z0-9]', '', 'g'));
  v_base := LEFT(COALESCE(NULLIF(v_base, ''), 'USER'), 8);

  LOOP
    IF v_suffix = 0 THEN
      v_candidate := (CASE WHEN v_profile.role = 'mentor' THEN 'DX-' ELSE 'ST-' END)
        || v_base || UPPER(SUBSTRING(MD5(p_user_id::text || v_suffix::text) FROM 1 FOR 3));
    ELSE
      v_candidate := (CASE WHEN v_profile.role = 'mentor' THEN 'DX-' ELSE 'ST-' END)
        || v_base || UPPER(SUBSTRING(MD5(gen_random_uuid()::text) FROM 1 FOR 4));
    END IF;

    BEGIN
      INSERT INTO public.referral_codes (
        code, owner_user_id, owner_role, link_type, target_mentor_id
      ) VALUES (
        v_candidate, p_user_id, v_profile.role, v_link_type,
        CASE WHEN v_profile.role = 'mentor' THEN p_user_id ELSE NULL END
      ) RETURNING * INTO v_created;
      RETURN v_created;
    EXCEPTION WHEN unique_violation THEN
      v_suffix := v_suffix + 1;
      IF v_suffix > 10 THEN
        RAISE EXCEPTION 'Could not allocate unique referral code.';
      END IF;
    END;
  END LOOP;
END;
$$;

-- Public non-PII resolver for /r/[code] & /mentors/[id]?ref=
CREATE OR REPLACE FUNCTION public.resolve_referral_code_public(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row RECORD;
BEGIN
  SELECT rc.id, rc.code, rc.link_type, rc.owner_role, rc.target_mentor_id, rc.is_active,
         split_part(COALESCE(p.full_name, 'DreamX Member'), ' ', 1) AS owner_first_name,
         mp.slug AS mentor_slug,
         mp.current_employer AS mentor_employer,
         mp.verification_status AS mentor_verification_status,
         mp.is_published AS mentor_is_published
  INTO v_row
  FROM public.referral_codes rc
  JOIN public.profiles p ON p.id = rc.owner_user_id
  LEFT JOIN public.mentor_profiles mp ON mp.id = rc.target_mentor_id
  WHERE UPPER(rc.code) = UPPER(trim(COALESCE(p_code, '')))
    AND rc.is_active = true
  LIMIT 1;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('valid', false);
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'code', v_row.code,
    'link_type', v_row.link_type,
    'owner_role', v_row.owner_role,
    'owner_first_name', v_row.owner_first_name,
    'target_mentor_id', v_row.target_mentor_id,
    'mentor_slug', v_row.mentor_slug,
    'mentor_employer', v_row.mentor_employer,
    'mentor_publishable', (v_row.mentor_verification_status = 'approved' AND v_row.mentor_is_published = true)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_referral_click(p_code TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE public.referral_codes
  SET clicks_count = clicks_count + 1
  WHERE UPPER(code) = UPPER(trim(COALESCE(p_code, '')))
    AND is_active = true;
$$;

-- Attribute a newly signed-up user once (blocks self-referral, duplicate email/bookings)
CREATE OR REPLACE FUNCTION public.attribute_user_referral(p_referred_user_id UUID, p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code RECORD;
  v_existing RECORD;
  v_referrer RECORD;
  v_referred RECORD;
  v_has_bookings BOOLEAN;
  v_welcome_paise BIGINT := 0;
  v_attr_id UUID;
BEGIN
  IF p_referred_user_id IS NULL OR NULLIF(trim(COALESCE(p_code, '')), '') IS NULL THEN
    RETURN jsonb_build_object('attributed', false, 'reason', 'MISSING_INPUT');
  END IF;

  SELECT * INTO v_existing FROM public.referral_attributions WHERE referred_user_id = p_referred_user_id;
  IF v_existing.id IS NOT NULL THEN
    RETURN jsonb_build_object('attributed', false, 'reason', 'ALREADY_ATTRIBUTED', 'code_id', v_existing.referral_code_id);
  END IF;

  SELECT * INTO v_code
  FROM public.referral_codes
  WHERE UPPER(code) = UPPER(trim(p_code)) AND is_active = true
  LIMIT 1;

  IF v_code.id IS NULL THEN
    RETURN jsonb_build_object('attributed', false, 'reason', 'INVALID_CODE');
  END IF;

  IF v_code.owner_user_id = p_referred_user_id THEN
    RETURN jsonb_build_object('attributed', false, 'reason', 'SELF_REFERRAL_BLOCKED');
  END IF;

  SELECT * INTO v_referrer FROM public.profiles WHERE id = v_code.owner_user_id;
  SELECT * INTO v_referred FROM public.profiles WHERE id = p_referred_user_id;

  IF v_referrer.id IS NULL OR v_referred.id IS NULL THEN
    RETURN jsonb_build_object('attributed', false, 'reason', 'PROFILE_NOT_FOUND');
  END IF;

  IF v_referred.email IS NOT NULL AND v_referrer.email IS NOT NULL AND LOWER(v_referred.email) = LOWER(v_referrer.email) THEN
    RETURN jsonb_build_object('attributed', false, 'reason', 'DUPLICATE_IDENTITY');
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.bookings WHERE student_id = p_referred_user_id AND status IN ('confirmed', 'in_progress', 'completed')
  ) INTO v_has_bookings;
  IF v_has_bookings THEN
    RETURN jsonb_build_object('attributed', false, 'reason', 'EXISTING_PAYING_USER');
  END IF;

  -- Student referrals roll the weighted welcome discount (₹10 to ₹100, avg ₹21.25)
  IF v_code.link_type = 'student_general' THEN
    v_welcome_paise := public.roll_weighted_scratch_paise();
  ELSE
    v_welcome_paise := 0;
  END IF;

  INSERT INTO public.referral_attributions (
    referral_code_id, referrer_user_id, referred_user_id, welcome_discount_paise
  ) VALUES (
    v_code.id, v_code.owner_user_id, p_referred_user_id, v_welcome_paise
  )
  ON CONFLICT (referred_user_id) DO NOTHING
  RETURNING id INTO v_attr_id;

  RETURN jsonb_build_object(
    'attributed', v_attr_id IS NOT NULL,
    'attribution_id', v_attr_id,
    'code', v_code.code,
    'link_type', v_code.link_type,
    'welcome_discount_paise', v_welcome_paise
  );
END;
$$;

-- Recompute & expire stale wallet entries before reading/redeeming
CREATE OR REPLACE FUNCTION public.sync_student_wallet_balance(p_user_id UUID)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_exp RECORD;
  v_balance BIGINT := 0;
BEGIN
  FOR v_exp IN
    SELECT id, remaining_paise
    FROM public.student_wallet_ledger
    WHERE user_id = p_user_id
      AND amount_paise > 0
      AND remaining_paise > 0
      AND is_expired = false
      AND expires_at IS NOT NULL
      AND expires_at < v_now
    FOR UPDATE
  LOOP
    UPDATE public.student_wallet_ledger
    SET is_expired = true, remaining_paise = 0
    WHERE id = v_exp.id;

    INSERT INTO public.student_wallet_ledger (
      user_id, entry_type, amount_paise, remaining_paise, description
    ) VALUES (
      p_user_id, 'expired_reclaim', -v_exp.remaining_paise, 0,
      'Expired unused credit reclaimed after validity window.'
    );
  END LOOP;

  SELECT COALESCE(SUM(remaining_paise), 0) INTO v_balance
  FROM public.student_wallet_ledger
  WHERE user_id = p_user_id AND amount_paise > 0 AND is_expired = false;

  UPDATE public.profiles
  SET wallet_balance_paise = GREATEST(0, v_balance),
      updated_at = v_now
  WHERE id = p_user_id;

  RETURN GREATEST(0, v_balance);
END;
$$;

-- Re-engagement Comeback Credit: Single non-stacking ₹40 credit for 14+ day inactive users (7-day expiry)
CREATE OR REPLACE FUNCTION public.grant_inactivity_comeback_credit(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_profile public.profiles%ROWTYPE;
  v_recent_activity TIMESTAMPTZ;
  v_active_comeback_id UUID;
  v_target_role TEXT;
  v_new_balance BIGINT;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF v_profile.id IS NULL OR v_profile.role != 'student' THEN
    RETURN jsonb_build_object('granted', false, 'reason', 'NOT_ELIGIBLE_ROLE');
  END IF;

  PERFORM public.sync_student_wallet_balance(p_user_id);

  -- Must not already have an active unused comeback drop
  SELECT id INTO v_active_comeback_id
  FROM public.student_wallet_ledger
  WHERE user_id = p_user_id
    AND entry_type = 'inactivity_comeback_drop'
    AND is_expired = false
    AND remaining_paise > 0
    AND (expires_at IS NULL OR expires_at > v_now)
  LIMIT 1;

  IF v_active_comeback_id IS NOT NULL THEN
    RETURN jsonb_build_object('granted', false, 'reason', 'COMEBACK_ALREADY_ACTIVE');
  END IF;

  -- Cooldown: never grant another comeback drop within 30 days of the last one
  IF EXISTS (
    SELECT 1 FROM public.student_wallet_ledger
    WHERE user_id = p_user_id
      AND entry_type = 'inactivity_comeback_drop'
      AND created_at > (v_now - INTERVAL '30 days')
  ) THEN
    RETURN jsonb_build_object('granted', false, 'reason', 'COMEBACK_COOLDOWN');
  END IF;

  SELECT GREATEST(
    COALESCE((SELECT MAX(created_at) FROM public.bookings WHERE student_id = p_user_id), v_profile.created_at),
    v_profile.created_at
  ) INTO v_recent_activity;

  IF v_recent_activity > (v_now - INTERVAL '14 days') THEN
    RETURN jsonb_build_object('granted', false, 'reason', 'RECENTLY_ACTIVE');
  END IF;

  SELECT target_role INTO v_target_role FROM public.student_profiles WHERE id = p_user_id;

  INSERT INTO public.student_wallet_ledger (
    user_id, entry_type, amount_paise, remaining_paise, description, expires_at
  ) VALUES (
    p_user_id,
    'inactivity_comeback_drop',
    4000,
    4000,
    '7-Day Career Comeback Credit for your ' || COALESCE(NULLIF(v_target_role, ''), 'target tech role') || ' prep (min booking ₹499).',
    v_now + INTERVAL '7 days'
  );

  v_new_balance := public.sync_student_wallet_balance(p_user_id);

  PERFORM public.create_system_notification(
    p_user_id,
    '₹40 Career Comeback Credit Unlocked (Expires in 7 Days)',
    'Your goal for ' || COALESCE(NULLIF(v_target_role, ''), 'career growth') || ' is waiting—apply ₹40 on any session >= ₹499 before expiry.',
    'promotion',
    'comeback_' || p_user_id::text || '_' || to_char(v_now, 'YYYYMMDD')
  );

  RETURN jsonb_build_object(
    'granted', true,
    'amount_paise', 4000,
    'expires_at', v_now + INTERVAL '7 days',
    'wallet_balance_paise', v_new_balance
  );
END;
$$;

-- Extended authoritative checkout quote (supports Membership, Bundle, Promo Coupon, Referral Welcome Discount + Wallet toggle)
CREATE OR REPLACE FUNCTION public.calculate_checkout_quote_v2(
  p_student_id UUID,
  p_service_code public.service_code DEFAULT NULL,
  p_is_bundle BOOLEAN DEFAULT false,
  p_bundle_service_codes public.service_code[] DEFAULT NULL,
  p_mentor_id UUID DEFAULT NULL,
  p_coupon_code TEXT DEFAULT NULL,
  p_use_wallet_credit BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sub public.user_subscriptions%ROWTYPE;
  v_original_paise BIGINT := 0;
  v_membership_pct NUMERIC(5, 4) := 0.0;
  v_membership_paise BIGINT := 0;
  v_bundle_paise BIGINT := 0;
  v_referral_paise BIGINT := 0;
  v_coupon_paise BIGINT := 0;
  v_coupon public.promo_coupons%ROWTYPE;
  v_coupon_user_uses INTEGER := 0;
  v_coupon_error TEXT := NULL;
  v_attr public.referral_attributions%ROWTYPE;
  v_has_paid_booking BOOLEAN := false;
  v_best_discount_paise BIGINT := 0;
  v_best_discount_type TEXT := 'none';
  v_applied_label TEXT := 'Standard Fee';
  v_after_discount_paise BIGINT := 0;
  v_wallet_available_paise BIGINT := 0;
  v_wallet_used_paise BIGINT := 0;
  v_final_payable_paise BIGINT := 0;
  v_mentor_payout_paise BIGINT := 0;
  v_platform_fee_paise BIGINT := 0;
  v_service_record RECORD;
  v_custom_price_paise BIGINT := NULL;
  v_code public.service_code;
BEGIN
  -- 1. Determine base list/custom price
  IF p_is_bundle THEN
    IF p_bundle_service_codes IS NULL OR array_length(p_bundle_service_codes, 1) != 3 THEN
      RAISE EXCEPTION 'A custom bundle must contain exactly 3 eligible services.';
    END IF;
    FOREACH v_code IN ARRAY p_bundle_service_codes LOOP
      SELECT list_paise INTO v_service_record FROM public.services WHERE code = v_code;
      IF v_service_record IS NULL THEN RAISE EXCEPTION 'Invalid service code in bundle: %', v_code; END IF;
      v_original_paise := v_original_paise + v_service_record.list_paise;
    END LOOP;
    v_bundle_paise := ROUND(v_original_paise * 0.0500);
  ELSE
    IF p_service_code IS NULL THEN RAISE EXCEPTION 'p_service_code is required for single service checkout.'; END IF;
    SELECT list_paise INTO v_service_record FROM public.services WHERE code = p_service_code;
    IF v_service_record IS NULL THEN RAISE EXCEPTION 'Service not found for code: %', p_service_code; END IF;

    IF p_mentor_id IS NOT NULL THEN
      SELECT custom_price_paise INTO v_custom_price_paise
      FROM public.mentor_custom_pricing mcp
      JOIN public.mentor_profiles mp ON mp.id = mcp.mentor_id
      WHERE mcp.mentor_id = p_mentor_id
        AND mcp.service_code = p_service_code
        AND mcp.is_active = true
        AND mp.advancement_status IN ('approved', 'partially_approved')
        AND mp.account_status = 'active';
    END IF;
    v_original_paise := COALESCE(v_custom_price_paise, v_service_record.list_paise);
  END IF;

  -- 2. Membership candidate
  SELECT * INTO v_sub
  FROM public.user_subscriptions
  WHERE user_id = p_student_id AND status = 'active' AND current_period_end > timezone('utc'::text, now())
  ORDER BY created_at DESC LIMIT 1;

  IF v_sub.id IS NOT NULL THEN
    IF v_sub.plan::text = 'elite' THEN v_membership_pct := 0.1000;
    ELSIF v_sub.plan::text = 'pro' THEN v_membership_pct := 0.0500;
    END IF;
    v_membership_paise := ROUND(v_original_paise * v_membership_pct);
  END IF;

  -- 3. Referral welcome discount candidate (first completed/captured booking, >= ₹499, within 30d window)
  IF v_original_paise >= 49900 THEN
    SELECT EXISTS (
      SELECT 1 FROM public.bookings WHERE student_id = p_student_id AND payment_status = 'captured'
    ) INTO v_has_paid_booking;

    IF NOT v_has_paid_booking THEN
      SELECT * INTO v_attr
      FROM public.referral_attributions
      WHERE referred_user_id = p_student_id
        AND status IN ('signed_up', 'booked_pending')
        AND expires_at > timezone('utc'::text, now())
        AND welcome_discount_paise > 0
      LIMIT 1;
      IF v_attr.id IS NOT NULL THEN
        v_referral_paise := LEAST(v_attr.welcome_discount_paise, v_original_paise - 10000);
      END IF;
    END IF;
  END IF;

  -- 4. Promo coupon candidate
  IF NULLIF(trim(COALESCE(p_coupon_code, '')), '') IS NOT NULL THEN
    SELECT * INTO v_coupon
    FROM public.promo_coupons
    WHERE UPPER(code) = UPPER(trim(p_coupon_code))
      AND is_active = true
    LIMIT 1;

    IF v_coupon.id IS NULL THEN
      v_coupon_error := 'Coupon code not found or inactive.';
    ELSIF v_coupon.valid_until IS NOT NULL AND v_coupon.valid_until < timezone('utc'::text, now()) THEN
      v_coupon_error := 'This coupon has expired.';
    ELSIF v_coupon.max_uses_total IS NOT NULL AND v_coupon.current_uses >= v_coupon.max_uses_total THEN
      v_coupon_error := 'Coupon usage limit reached.';
    ELSIF v_original_paise < v_coupon.min_order_paise THEN
      v_coupon_error := 'Minimum booking of ₹' || ROUND(v_coupon.min_order_paise / 100.0)::TEXT || ' required.';
    ELSIF NOT ('ALL' = ANY(v_coupon.eligible_services)) AND p_service_code IS NOT NULL AND NOT (p_service_code::text = ANY(v_coupon.eligible_services)) THEN
      v_coupon_error := 'Coupon is not valid for ' || p_service_code::text || '.';
    ELSE
      SELECT COUNT(*) INTO v_coupon_user_uses
      FROM public.promo_coupon_redemptions
      WHERE coupon_id = v_coupon.id AND user_id = p_student_id;

      IF v_coupon_user_uses >= v_coupon.max_uses_per_user THEN
        v_coupon_error := 'You have already used this coupon.';
      ELSE
        IF v_coupon.discount_type = 'flat_paise' THEN
          v_coupon_paise := v_coupon.discount_value;
        ELSE
          v_coupon_paise := ROUND(v_original_paise * (v_coupon.discount_value::NUMERIC / 100.0));
          IF v_coupon.max_discount_paise IS NOT NULL THEN
            v_coupon_paise := LEAST(v_coupon_paise, v_coupon.max_discount_paise);
          END IF;
        END IF;
        v_coupon_paise := LEAST(v_coupon_paise, GREATEST(0, v_original_paise - 10000));
      END IF;
    END IF;
  END IF;

  -- 5. PRD §7.3 Single Better Eligible Discount Rule (never stack)
  v_best_discount_paise := v_membership_paise;
  v_best_discount_type := CASE WHEN v_membership_paise > 0 THEN 'membership_' || COALESCE(v_sub.plan::text, 'pro') ELSE 'none' END;
  v_applied_label := CASE WHEN v_membership_paise > 0 THEN UPPER(COALESCE(v_sub.plan::text, 'PRO')) || ' Membership Discount' ELSE 'Standard Fee' END;

  IF v_bundle_paise > v_best_discount_paise THEN
    v_best_discount_paise := v_bundle_paise;
    v_best_discount_type := 'bundle';
    v_applied_label := '3-Service Bundle (5%)';
  END IF;

  IF v_referral_paise > v_best_discount_paise THEN
    v_best_discount_paise := v_referral_paise;
    v_best_discount_type := 'referral_welcome';
    v_applied_label := 'Referral Welcome Reward';
  END IF;

  IF v_coupon_paise > v_best_discount_paise THEN
    v_best_discount_paise := v_coupon_paise;
    v_best_discount_type := 'promo_coupon';
    v_applied_label := 'Coupon ' || v_coupon.code;
  END IF;

  v_after_discount_paise := GREATEST(10000, v_original_paise - v_best_discount_paise);

  -- 6. Optional DreamX Wallet balance deduction (min booking ₹499 for wallet redemption; leave at least ₹100 payable or 0 if allowed >= ₹1)
  v_wallet_available_paise := public.sync_student_wallet_balance(p_student_id);
  IF p_use_wallet_credit AND v_wallet_available_paise > 0 AND v_original_paise >= 49900 THEN
    -- Keep at least ₹100 (10000 paise) Razorpay order minimum so standard order verification always succeeds cleanly
    v_wallet_used_paise := LEAST(v_wallet_available_paise, GREATEST(0, v_after_discount_paise - 10000));
  END IF;

  v_final_payable_paise := v_after_discount_paise - v_wallet_used_paise;
  v_mentor_payout_paise := ROUND(v_original_paise * 0.80);
  v_platform_fee_paise := v_original_paise - v_mentor_payout_paise;

  RETURN jsonb_build_object(
    'student_id', p_student_id,
    'is_bundle', p_is_bundle,
    'membership_plan', COALESCE(v_sub.plan::TEXT, 'free'),
    'custom_pricing_applied', v_custom_price_paise IS NOT NULL,
    'original_amount_paise', v_original_paise,
    'discount_type', v_best_discount_type,
    'applied_label', v_applied_label,
    'discount_paise', v_best_discount_paise,
    'coupon_code', CASE WHEN v_best_discount_type = 'promo_coupon' THEN v_coupon.code ELSE NULL END,
    'coupon_error', v_coupon_error,
    'referral_attribution_id', CASE WHEN v_best_discount_type = 'referral_welcome' THEN v_attr.id ELSE NULL END,
    'wallet_available_paise', v_wallet_available_paise,
    'wallet_used_paise', v_wallet_used_paise,
    'final_amount_paise', v_final_payable_paise,
    'mentor_payout_paise', v_mentor_payout_paise,
    'platform_fee_paise', v_platform_fee_paise
  );
END;
$$;

-- Apply coupon + FIFO wallet deduction onto a newly held booking atomically before Razorpay order creation
CREATE OR REPLACE FUNCTION public.apply_checkout_wallet_and_coupon(
  p_booking_id UUID,
  p_student_id UUID,
  p_coupon_code TEXT DEFAULT NULL,
  p_use_wallet_credit BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_quote JSONB;
  v_wallet_needed BIGINT;
  v_row RECORD;
  v_take BIGINT;
  v_coupon_code TEXT;
  v_coupon_id UUID;
  v_discount_paise BIGINT;
  v_discount_type TEXT;
  v_final_paise BIGINT;
BEGIN
  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id AND student_id = p_student_id FOR UPDATE;
  IF v_booking.id IS NULL THEN
    RAISE EXCEPTION 'Booking not found.';
  END IF;
  IF v_booking.status != 'held' OR v_booking.payment_status = 'captured' THEN
    RAISE EXCEPTION 'Cannot re-price booking in current state.';
  END IF;

  v_quote := public.calculate_checkout_quote_v2(
    p_student_id,
    v_booking.service_code,
    false,
    NULL,
    v_booking.mentor_id,
    p_coupon_code,
    p_use_wallet_credit
  );

  v_wallet_needed := COALESCE((v_quote->>'wallet_used_paise')::BIGINT, 0);
  v_discount_paise := COALESCE((v_quote->>'discount_paise')::BIGINT, 0);
  v_discount_type := v_quote->>'discount_type';
  v_coupon_code := NULLIF(v_quote->>'coupon_code', '');
  v_final_paise := COALESCE((v_quote->>'final_amount_paise')::BIGINT, v_booking.amount_paise);

  -- Deduct wallet FIFO by earliest expiry so expiring credits are consumed first!
  IF v_wallet_needed > 0 AND v_booking.wallet_used_paise = 0 THEN
    FOR v_row IN
      SELECT id, remaining_paise
      FROM public.student_wallet_ledger
      WHERE user_id = p_student_id
        AND amount_paise > 0
        AND remaining_paise > 0
        AND is_expired = false
      ORDER BY expires_at ASC NULLS LAST, created_at ASC
      FOR UPDATE
    LOOP
      EXIT WHEN v_wallet_needed <= 0;
      v_take := LEAST(v_wallet_needed, v_row.remaining_paise);
      UPDATE public.student_wallet_ledger
      SET remaining_paise = remaining_paise - v_take
      WHERE id = v_row.id;
      v_wallet_needed := v_wallet_needed - v_take;
    END LOOP;

    IF COALESCE((v_quote->>'wallet_used_paise')::BIGINT, 0) > 0 THEN
      INSERT INTO public.student_wallet_ledger (
        user_id, entry_type, amount_paise, remaining_paise, booking_id, description
      ) VALUES (
        p_student_id,
        'booking_checkout_redemption',
        -COALESCE((v_quote->>'wallet_used_paise')::BIGINT, 0),
        0,
        p_booking_id,
        'Applied wallet credit on booking ' || v_booking.booking_ref
      );
      PERFORM public.sync_student_wallet_balance(p_student_id);
    END IF;
  END IF;

  IF v_coupon_code IS NOT NULL AND v_booking.coupon_code IS NULL THEN
    SELECT id INTO v_coupon_id FROM public.promo_coupons WHERE UPPER(code) = UPPER(v_coupon_code) FOR UPDATE;
    IF v_coupon_id IS NOT NULL THEN
      INSERT INTO public.promo_coupon_redemptions (coupon_id, user_id, booking_id, discount_paise)
      VALUES (v_coupon_id, p_student_id, p_booking_id, v_discount_paise)
      ON CONFLICT (booking_id) DO NOTHING;

      UPDATE public.promo_coupons SET current_uses = current_uses + 1 WHERE id = v_coupon_id;
    END IF;
  END IF;

  UPDATE public.bookings
  SET amount_paise = v_final_paise,
      coupon_code = COALESCE(v_booking.coupon_code, v_coupon_code),
      coupon_discount_paise = CASE WHEN v_discount_type = 'promo_coupon' THEN v_discount_paise ELSE v_booking.coupon_discount_paise END,
      referral_discount_paise = CASE WHEN v_discount_type = 'referral_welcome' THEN v_discount_paise ELSE v_booking.referral_discount_paise END,
      referral_attribution_id = COALESCE(v_booking.referral_attribution_id, NULLIF(v_quote->>'referral_attribution_id', '')::UUID),
      wallet_used_paise = COALESCE(NULLIF(v_booking.wallet_used_paise, 0), COALESCE((v_quote->>'wallet_used_paise')::BIGINT, 0)),
      updated_at = timezone('utc'::text, now())
  WHERE id = p_booking_id;

  RETURN v_quote;
END;
$$;

-- Evaluate and award earned badges idempotently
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
    RETURN jsonb_build_object('total_xp', 0, 'newly_unlocked', '[]'::jsonb);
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

-- Trigger & Sync Rewards across Booking Lifecycle (Confirm -> Complete -> Scratch -> Cancel/Refund)
CREATE OR REPLACE FUNCTION public.sync_booking_referral_lifecycle(p_booking_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_attr public.referral_attributions%ROWTYPE;
  v_code public.referral_codes%ROWTYPE;
  v_settlement public.mentor_settlements%ROWTYPE;
  v_reward public.referral_reward_ledger%ROWTYPE;
  v_list_paise BIGINT;
  v_comm_paise BIGINT;
  v_comm_kind TEXT;
  v_reward_type TEXT;
  v_beneficiary_role public.user_role;
  v_is_scratched BOOLEAN := true;
  v_qual_count INTEGER;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id;
  IF v_booking.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'NOT_FOUND');
  END IF;

  -- Reversal on cancel / refund: void pending reward & restore redeemed wallet credit
  IF v_booking.status IN ('cancelled', 'refunded') THEN
    UPDATE public.referral_reward_ledger
    SET status = 'voided_refund'
    WHERE booking_id = p_booking_id AND status = 'pending_completion';

    UPDATE public.referral_attributions
    SET status = CASE WHEN status = 'booked_pending' THEN 'signed_up' ELSE status END
    WHERE referred_user_id = v_booking.student_id;

    IF v_booking.wallet_used_paise > 0 AND NOT EXISTS (
      SELECT 1 FROM public.student_wallet_ledger
      WHERE booking_id = p_booking_id AND entry_type = 'refund_reversal'
    ) THEN
      INSERT INTO public.student_wallet_ledger (
        user_id, entry_type, amount_paise, remaining_paise, booking_id, description, expires_at
      ) VALUES (
        v_booking.student_id, 'refund_reversal', v_booking.wallet_used_paise, v_booking.wallet_used_paise,
        p_booking_id, 'Wallet credit restored on cancelled booking ' || v_booking.booking_ref,
        v_now + INTERVAL '60 days'
      );
      PERFORM public.sync_student_wallet_balance(v_booking.student_id);
    END IF;

    RETURN jsonb_build_object('ok', true, 'phase', 'voided_on_cancel');
  END IF;

  -- Check if student has an active referral attribution eligible on this booking
  SELECT * INTO v_attr
  FROM public.referral_attributions
  WHERE referred_user_id = v_booking.student_id
    AND status IN ('signed_up', 'booked_pending', 'qualified')
    AND expires_at > v_booking.created_at
  LIMIT 1;

  IF v_attr.id IS NOT NULL THEN
    SELECT * INTO v_code FROM public.referral_codes WHERE id = v_attr.referral_code_id;
    SELECT * INTO v_settlement FROM public.mentor_settlements WHERE booking_id = p_booking_id;
    v_list_paise := GREATEST(COALESCE(v_settlement.gross_amount_paise, v_booking.amount_paise), 0);

    -- Ensure pending_completion reward exists when confirmed/in_progress/completed (>= ₹499 base)
    IF v_booking.status IN ('confirmed', 'in_progress', 'completed') AND v_list_paise >= 49900 THEN
      IF NOT EXISTS (SELECT 1 FROM public.referral_reward_ledger WHERE booking_id = p_booking_id) THEN
        -- Only first booking qualifies unless booked_pending -> qualified on the SAME attribution
        IF NOT EXISTS (
          SELECT 1 FROM public.referral_reward_ledger
          WHERE attribution_id = v_attr.id AND status IN ('pending_completion', 'unlocked', 'paid_out')
        ) THEN
          IF v_code.link_type = 'mentor_direct' THEN
            v_reward_type := 'mentor_commission_inr';
            v_beneficiary_role := 'mentor';
            IF v_booking.mentor_id = v_code.owner_user_id THEN
              v_comm_kind := 'mentor_direct_5pct';
              v_comm_paise := ROUND(v_list_paise * 0.05);
            ELSE
              v_comm_kind := 'mentor_cross_2_5pct';
              v_comm_paise := ROUND(v_list_paise * 0.025);
            END IF;
            v_is_scratched := true;
          ELSE
            v_reward_type := 'student_wallet_credit';
            v_beneficiary_role := 'student';
            v_comm_kind := 'student_scratch';
            v_comm_paise := public.roll_weighted_scratch_paise();
            v_is_scratched := false;
          END IF;

          INSERT INTO public.referral_reward_ledger (
            attribution_id, booking_id, beneficiary_user_id, beneficiary_role,
            commission_kind, reward_type, amount_paise, is_scratched, status,
            settlement_id, expires_at
          ) VALUES (
            v_attr.id, p_booking_id, v_code.owner_user_id, v_beneficiary_role,
            v_comm_kind, v_reward_type, v_comm_paise, v_is_scratched, 'pending_completion',
            v_settlement.id,
            CASE WHEN v_reward_type = 'student_wallet_credit' THEN v_now + INTERVAL '60 days' ELSE NULL END
          );

          UPDATE public.referral_attributions
          SET status = 'booked_pending'
          WHERE id = v_attr.id AND status = 'signed_up';
        END IF;
      END IF;
    END IF;

    -- Promote pending_completion -> unlocked once booking finishes!
    IF v_booking.status = 'completed' THEN
      SELECT * INTO v_reward
      FROM public.referral_reward_ledger
      WHERE booking_id = p_booking_id AND status = 'pending_completion'
      FOR UPDATE;

      IF v_reward.id IS NOT NULL THEN
        UPDATE public.referral_reward_ledger
        SET status = 'unlocked',
            unlocked_at = v_now,
            expires_at = CASE WHEN reward_type = 'student_wallet_credit' THEN v_now + INTERVAL '60 days' ELSE NULL END
        WHERE id = v_reward.id;

        UPDATE public.referral_attributions
        SET status = 'qualified'
        WHERE id = v_attr.id;

        IF v_reward.reward_type = 'mentor_commission_inr' THEN
          PERFORM public.create_system_notification(
            v_reward.beneficiary_user_id,
            'Referral Commission Unlocked (+₹' || ROUND(v_reward.amount_paise / 100.0)::TEXT || ')',
            'Your referred booking ' || v_booking.booking_ref || ' completed! Added to your payout ledger.',
            'payout',
            'ref_comm_' || v_reward.id::text
          );
        ELSE
          PERFORM public.create_system_notification(
            v_reward.beneficiary_user_id,
            'New Referral Scratch Card Unlocked (Win up to ₹100)!',
            'Your referred friend finished their session. Open Refer & Earn to scratch & reveal your reward!',
            'reward',
            'ref_scratch_' || v_reward.id::text
          );

          -- Check 5-referral Ambassador Milestone (₹599 bonus wallet credit)
          SELECT COUNT(*) INTO v_qual_count
          FROM public.referral_reward_ledger
          WHERE beneficiary_user_id = v_reward.beneficiary_user_id
            AND commission_kind = 'student_scratch'
            AND status IN ('unlocked', 'paid_out');

          IF v_qual_count = 5 AND NOT EXISTS (
            SELECT 1 FROM public.referral_reward_ledger
            WHERE beneficiary_user_id = v_reward.beneficiary_user_id
              AND commission_kind = 'ambassador_milestone'
          ) THEN
            INSERT INTO public.referral_reward_ledger (
              beneficiary_user_id, beneficiary_role, commission_kind, reward_type,
              amount_paise, is_scratched, status, unlocked_at, expires_at
            ) VALUES (
              v_reward.beneficiary_user_id, 'student', 'ambassador_milestone', 'student_wallet_credit',
              59900, true, 'unlocked', v_now, v_now + INTERVAL '60 days'
            );

            INSERT INTO public.student_wallet_ledger (
              user_id, entry_type, amount_paise, remaining_paise, description, expires_at
            ) VALUES (
              v_reward.beneficiary_user_id, 'ambassador_bonus', 59900, 59900,
              '5-Referral Ambassador Milestone Bonus (₹599 S01 Voucher Credit)', v_now + INTERVAL '60 days'
            );
            PERFORM public.sync_student_wallet_balance(v_reward.beneficiary_user_id);
          END IF;
        END IF;
      END IF;
    END IF;
  END IF;

  -- Evaluate badges for both mentor & student when session completes
  IF v_booking.status = 'completed' THEN
    PERFORM public.evaluate_user_achievements(v_booking.mentor_id);
    PERFORM public.evaluate_user_achievements(v_booking.student_id);
  END IF;

  RETURN jsonb_build_object('ok', true, 'status', v_booking.status);
END;
$$;

-- Student scratches an unlocked referral scratch card (reveals amount & credits DreamX Wallet atomically)
CREATE OR REPLACE FUNCTION public.scratch_referral_reward(p_reward_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_reward public.referral_reward_ledger%ROWTYPE;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_new_balance BIGINT;
BEGIN
  SELECT * INTO v_reward
  FROM public.referral_reward_ledger
  WHERE id = p_reward_id AND beneficiary_user_id = p_user_id
  FOR UPDATE;

  IF v_reward.id IS NULL THEN
    RAISE EXCEPTION 'Scratch card not found.';
  END IF;
  IF v_reward.status != 'unlocked' THEN
    RAISE EXCEPTION 'Scratch card unlocks once your friend finishes their session.';
  END IF;
  IF v_reward.is_scratched THEN
    v_new_balance := public.sync_student_wallet_balance(p_user_id);
    RETURN jsonb_build_object(
      'already_scratched', true,
      'amount_paise', v_reward.amount_paise,
      'wallet_balance_paise', v_new_balance
    );
  END IF;

  UPDATE public.referral_reward_ledger
  SET is_scratched = true,
      scratched_at = v_now,
      expires_at = v_now + INTERVAL '60 days'
  WHERE id = p_reward_id;

  INSERT INTO public.student_wallet_ledger (
    user_id, entry_type, amount_paise, remaining_paise, reward_id, description, expires_at
  ) VALUES (
    p_user_id,
    'referral_scratch_unlock',
    v_reward.amount_paise,
    v_reward.amount_paise,
    v_reward.id,
    'Referral Scratch Card Revealed (+₹' || ROUND(v_reward.amount_paise / 100.0)::TEXT || ')',
    v_now + INTERVAL '60 days'
  );

  v_new_balance := public.sync_student_wallet_balance(p_user_id);
  PERFORM public.evaluate_user_achievements(p_user_id);

  RETURN jsonb_build_object(
    'already_scratched', false,
    'amount_paise', v_reward.amount_paise,
    'expires_at', v_now + INTERVAL '60 days',
    'wallet_balance_paise', v_new_balance
  );
END;
$$;

-- DB trigger so EVERY booking status transition automatically keeps referrals & badges in sync
CREATE OR REPLACE FUNCTION public.trg_bookings_sync_referral_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IN ('confirmed', 'completed') THEN
      PERFORM public.sync_booking_referral_lifecycle(NEW.id);
    END IF;
  ELSIF TG_OP = 'UPDATE' AND (OLD.status IS DISTINCT FROM NEW.status OR OLD.payment_status IS DISTINCT FROM NEW.payment_status) THEN
    IF NEW.status IN ('confirmed', 'completed', 'cancelled', 'refunded') THEN
      PERFORM public.sync_booking_referral_lifecycle(NEW.id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_after_booking_referral_sync ON public.bookings;
CREATE TRIGGER trg_after_booking_referral_sync
  AFTER INSERT OR UPDATE OF status, payment_status ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_bookings_sync_referral_lifecycle();

GRANT EXECUTE ON FUNCTION public.roll_weighted_scratch_paise() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ensure_my_referral_code(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.resolve_referral_code_public(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_referral_click(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.attribute_user_referral(UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sync_student_wallet_balance(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.grant_inactivity_comeback_credit(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.calculate_checkout_quote_v2(UUID, public.service_code, BOOLEAN, public.service_code[], UUID, TEXT, BOOLEAN) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.apply_checkout_wallet_and_coupon(UUID, UUID, TEXT, BOOLEAN) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.evaluate_user_achievements(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sync_booking_referral_lifecycle(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.scratch_referral_reward(UUID, UUID) TO authenticated, service_role;
