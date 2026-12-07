-- Add Smart Match payment reference persistence and Razorpay subscription ID support

ALTER TABLE public.smart_match_requests
  ADD COLUMN IF NOT EXISTS payment_reference text;

CREATE OR REPLACE FUNCTION public.accept_smart_match_offer(
  p_request_id uuid,
  p_mentor_id uuid,
  p_session_start timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_session_end timestamp with time zone DEFAULT NULL::timestamp with time zone
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_req RECORD;
  v_mentor RECORD;
  v_svc_approved public.verification_status;
  v_booking_ref TEXT;
  v_booking_id UUID;
  v_start TIMESTAMPTZ;
  v_end TIMESTAMPTZ;
  v_duration INTEGER := 45;
  v_settlement JSONB;
  v_gross_paise BIGINT;
  v_mentor_net_paise BIGINT;
  v_platform_fee_paise BIGINT;
  v_overlap_id UUID;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_mentor_id THEN
    RAISE EXCEPTION 'Unauthorized: cannot accept Smart Match offer for another mentor.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('dreamx_mentor_claim_' || p_mentor_id::text));

  SELECT * INTO v_mentor FROM public.mentor_profiles WHERE id = p_mentor_id FOR SHARE;
  IF v_mentor IS NULL OR v_mentor.verification_status != 'approved' OR v_mentor.account_status != 'active' THEN
    RAISE EXCEPTION 'Account ineligible: mentor verification or active standing required.';
  END IF;

  SELECT * INTO v_req FROM public.smart_match_requests WHERE id = p_request_id FOR UPDATE;
  IF v_req IS NULL THEN
    RAISE EXCEPTION 'Smart Match request not found.';
  END IF;

  SELECT status INTO v_svc_approved
  FROM public.mentor_service_approvals
  WHERE mentor_id = p_mentor_id AND service_code = v_req.service_code AND active_for_bookings = true;

  IF v_svc_approved IS NULL OR v_svc_approved != 'approved' THEN
    RAISE EXCEPTION 'Service % is not approved on your mentor profile.', v_req.service_code;
  END IF;

  IF v_req.status = 'matched' THEN
    RAISE EXCEPTION 'OFFER_ALREADY_ACCEPTED: Another mentor has already accepted this session.';
  END IF;

  IF v_req.status IN ('cancelled', 'refunded') THEN
    RAISE EXCEPTION 'OFFER_CLOSED: This Smart Match request is no longer active.';
  END IF;

  IF v_req.timeout_at < timezone('utc'::text, now()) THEN
    UPDATE public.smart_match_requests SET status = 'timeout_fallback', updated_at = timezone('utc'::text, now()) WHERE id = p_request_id;
    RAISE EXCEPTION 'OFFER_EXPIRED: The Smart Match acceptance window has expired.';
  END IF;

  SELECT duration_minutes INTO v_duration FROM public.services WHERE code = v_req.service_code;
  v_duration := COALESCE(v_duration, 45);
  v_start := COALESCE(p_session_start, timezone('utc'::text, now()) + INTERVAL '1 day');
  v_end := COALESCE(p_session_end, v_start + make_interval(mins => v_duration));

  SELECT id INTO v_overlap_id
  FROM public.bookings
  WHERE mentor_id = p_mentor_id
    AND status IN ('held', 'confirmed', 'in_progress')
    AND (status != 'held' OR hold_expires_at IS NULL OR hold_expires_at >= timezone('utc'::text, now()))
    AND (session_start, session_end) OVERLAPS (v_start, v_end)
  LIMIT 1;
  IF v_overlap_id IS NOT NULL THEN
    RAISE EXCEPTION 'SLOT_CONFLICT: You already have another active or held booking overlapping this time window.';
  END IF;

  v_settlement := public.compute_authoritative_mentor_settlement(p_mentor_id, v_req.service_code, v_req.amount_paise);
  v_gross_paise := (v_settlement->>'gross_paise')::BIGINT;
  v_mentor_net_paise := (v_settlement->>'mentor_net_paise')::BIGINT;
  v_platform_fee_paise := (v_settlement->>'platform_fee_paise')::BIGINT;

  v_booking_ref := 'DX-SM-' || UPPER(SUBSTRING(MD5(gen_random_uuid()::text) FROM 1 FOR 8));

  INSERT INTO public.bookings (
    booking_ref, student_id, mentor_id, service_code,
    session_start, session_end, duration_minutes, amount_paise,
    status, payment_status, payment_reference, meeting_url,
    pre_session_notes, candidate_resume_url
  ) VALUES (
    v_booking_ref, v_req.student_id, p_mentor_id, v_req.service_code,
    v_start, v_end, ROUND(EXTRACT(EPOCH FROM (v_end - v_start)) / 60)::INTEGER, v_req.amount_paise,
    'confirmed', 'captured', COALESCE(NULLIF(v_req.payment_reference, ''), 'SMART_MATCH_ESCROW_' || v_req.request_ref),
    'https://meet.google.com/dxm-' || SUBSTRING(MD5(v_req.id::text) FROM 1 FOR 7),
    v_req.pre_session_notes, v_req.resume_url
  ) RETURNING id INTO v_booking_id;

  INSERT INTO public.mentor_settlements (
    mentor_id, booking_id, gross_amount_paise, platform_fee_paise, tds_deduction_paise, net_payout_paise, payout_status
  ) VALUES (
    p_mentor_id, v_booking_id, v_gross_paise, v_platform_fee_paise, 0, v_mentor_net_paise, 'in_escrow'
  ) ON CONFLICT (booking_id) DO NOTHING;

  UPDATE public.smart_match_requests
  SET status = 'matched', matched_mentor_id = p_mentor_id, matched_booking_id = v_booking_id, updated_at = timezone('utc'::text, now())
  WHERE id = p_request_id;

  UPDATE public.smart_match_dispatches
  SET status = 'accepted', responded_at = timezone('utc'::text, now()), updated_at = timezone('utc'::text, now())
  WHERE request_id = p_request_id AND mentor_id = p_mentor_id;

  UPDATE public.smart_match_dispatches
  SET status = 'expired', updated_at = timezone('utc'::text, now())
  WHERE request_id = p_request_id AND mentor_id != p_mentor_id;

  PERFORM public.create_system_notification(
    v_req.student_id,
    'Smart Match Confirmed (' || v_booking_ref || ')',
    'A verified mentor accepted your ' || v_req.service_code::text || ' Smart Match request.',
    'smart_match',
    'smart_match_matched_' || p_request_id::text
  );

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', v_booking_id,
    'booking_ref', v_booking_ref,
    'mentor_id', p_mentor_id,
    'gross_list_paise', v_gross_paise,
    'mentor_payout_paise', v_mentor_net_paise,
    'status', 'matched'
  );
END;
$function$;

DROP FUNCTION IF EXISTS public.create_smart_match_request(uuid, service_code, bigint, jsonb, text, text, text);
CREATE OR REPLACE FUNCTION public.create_smart_match_request(
  p_student_id uuid,
  p_service_code service_code,
  p_amount_paise bigint,
  p_preferred_windows jsonb DEFAULT '[]'::jsonb,
  p_target_role text DEFAULT NULL::text,
  p_pre_session_notes text DEFAULT NULL::text,
  p_resume_url text DEFAULT NULL::text,
  p_payment_reference text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
    v_req_ref TEXT;
    v_new_req_id UUID;
    v_eligible_mentor RECORD;
    v_dispatched_count INTEGER := 0;
BEGIN
    v_req_ref := 'REQ-' || UPPER(SUBSTRING(MD5(gen_random_uuid()::text) FROM 1 FOR 6));

    INSERT INTO public.smart_match_requests (
        request_ref,
        student_id,
        service_code,
        amount_paise,
        preferred_windows,
        target_role,
        pre_session_notes,
        resume_url,
        payment_reference,
        status,
        current_wave,
        wave_1_dispatched_at,
        timeout_at
    ) VALUES (
        v_req_ref,
        p_student_id,
        p_service_code,
        p_amount_paise,
        p_preferred_windows,
        p_target_role,
        p_pre_session_notes,
        p_resume_url,
        NULLIF(trim(COALESCE(p_payment_reference, '')), ''),
        'wave_1',
        1,
        timezone('utc'::text, now()),
        timezone('utc'::text, now()) + INTERVAL '2 hours'
    ) RETURNING id INTO v_new_req_id;

    FOR v_eligible_mentor IN
        SELECT msa.mentor_id, mp.sla_compliance_rate, mp.rating
        FROM public.mentor_service_approvals msa
        JOIN public.mentor_profiles mp ON mp.id = msa.mentor_id
        WHERE msa.service_code = p_service_code
          AND msa.status = 'approved'
          AND mp.verification_status = 'approved'
          AND msa.mentor_id != p_student_id
        ORDER BY mp.rating DESC, mp.sla_compliance_rate DESC
        LIMIT 5
    LOOP
        INSERT INTO public.smart_match_dispatches (
            request_id,
            mentor_id,
            wave,
            match_score,
            status
        ) VALUES (
            v_new_req_id,
            v_eligible_mentor.mentor_id,
            1,
            ROUND(88 + (RANDOM() * 10)::NUMERIC, 1),
            'dispatched'
        ) ON CONFLICT (request_id, mentor_id) DO NOTHING;

        v_dispatched_count := v_dispatched_count + 1;
    END LOOP;

    INSERT INTO public.audit_logs (
        actor_id,
        action,
        target_type,
        target_id,
        reason_code,
        metadata
    ) VALUES (
        p_student_id,
        'SMART_MATCH_DISPATCHED',
        'smart_match_request',
        v_new_req_id::text,
        'WAVE_1_INITIALIZED',
        jsonb_build_object(
            'service_code', p_service_code,
            'dispatched_count', v_dispatched_count,
            'payment_reference', p_payment_reference,
            'timeout_at', timezone('utc'::text, now()) + INTERVAL '2 hours'
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'request_id', v_new_req_id,
        'request_ref', v_req_ref,
        'wave', 1,
        'dispatched_mentors', v_dispatched_count,
        'timeout_at', timezone('utc'::text, now()) + INTERVAL '2 hours'
    );
END;
$function$;

DROP FUNCTION IF EXISTS public.subscribe_membership_plan(uuid, membership_plan, billing_cycle, text);
CREATE OR REPLACE FUNCTION public.subscribe_membership_plan(
  p_user_id uuid,
  p_plan membership_plan,
  p_billing_cycle billing_cycle DEFAULT 'monthly'::billing_cycle,
  p_payment_reference text DEFAULT NULL::text,
  p_provider_subscription_id text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
    v_amount_paise BIGINT;
    v_period_start TIMESTAMPTZ := timezone('utc'::text, now());
    v_period_end TIMESTAMPTZ;
    v_sub_id UUID;
BEGIN
    IF p_plan = 'free' THEN
        UPDATE public.user_subscriptions
        SET status = 'cancelled',
            cancel_at_period_end = true,
            cancelled_at = timezone('utc'::text, now()),
            updated_at = timezone('utc'::text, now())
        WHERE user_id = p_user_id AND status = 'active';

        RETURN jsonb_build_object(
            'success', true,
            'plan', 'free',
            'message', 'Subscription reset to Free Tier.'
        );
    END IF;

    IF p_plan = 'pro' THEN
        IF p_billing_cycle = 'yearly' THEN
            v_amount_paise := 178800; -- ₹1,788
            v_period_end := v_period_start + INTERVAL '1 year';
        ELSE
            v_amount_paise := 19900; -- ₹199
            v_period_end := v_period_start + INTERVAL '1 month';
        END IF;
    ELSIF p_plan = 'elite' THEN
        IF p_billing_cycle = 'yearly' THEN
            v_amount_paise := 418800; -- ₹4,188
            v_period_end := v_period_start + INTERVAL '1 year';
        ELSE
            v_amount_paise := 39900; -- ₹399
            v_period_end := v_period_start + INTERVAL '1 month';
        END IF;
    ELSE
        RAISE EXCEPTION 'Invalid membership plan.';
    END IF;

    UPDATE public.user_subscriptions
    SET status = 'expired',
        updated_at = timezone('utc'::text, now())
    WHERE user_id = p_user_id AND status = 'active';

    INSERT INTO public.user_subscriptions (
        user_id,
        plan,
        billing_cycle,
        status,
        amount_paise,
        current_period_start,
        current_period_end,
        cancel_at_period_end,
        provider_subscription_id,
        payment_reference
    ) VALUES (
        p_user_id,
        p_plan,
        p_billing_cycle,
        'active',
        v_amount_paise,
        v_period_start,
        v_period_end,
        false,
        NULLIF(trim(COALESCE(p_provider_subscription_id, '')), ''),
        COALESCE(p_payment_reference, 'SUB-PAY-' || ROUND(EXTRACT(EPOCH FROM now()))::TEXT)
    ) RETURNING id INTO v_sub_id;

    RETURN jsonb_build_object(
        'success', true,
        'subscription_id', v_sub_id,
        'plan', p_plan,
        'billing_cycle', p_billing_cycle,
        'amount_paise', v_amount_paise,
        'provider_subscription_id', p_provider_subscription_id,
        'current_period_start', v_period_start,
        'current_period_end', v_period_end
    );
END;
$function$;
