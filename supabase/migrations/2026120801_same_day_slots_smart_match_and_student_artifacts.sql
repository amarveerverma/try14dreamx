-- Enable same-day Smart Match fallback, auto-attach shared student resume on direct/Smart Match checkout,
-- and expose verified counterpart links (LinkedIn, GitHub, Portfolio, Resume availability) to session mentors.

DROP FUNCTION IF EXISTS public.get_booking_counterpart_profiles(UUID[]);

CREATE OR REPLACE FUNCTION public.get_booking_counterpart_profiles(
  p_booking_ids UUID[] DEFAULT NULL
)
RETURNS TABLE (
  booking_id UUID,
  counterpart_id UUID,
  counterpart_role TEXT,
  full_name TEXT,
  avatar_url TEXT,
  headline TEXT,
  employer TEXT,
  job_title TEXT,
  slug TEXT,
  verification_status public.verification_status,
  linkedin_url TEXT,
  github_url TEXT,
  portfolio_url TEXT,
  has_resume BOOLEAN,
  target_role TEXT,
  target_domain TEXT,
  career_stage TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    b.id AS booking_id,
    CASE WHEN (SELECT auth.uid()) = b.student_id THEN b.mentor_id ELSE b.student_id END AS counterpart_id,
    CASE WHEN (SELECT auth.uid()) = b.student_id THEN 'mentor' ELSE 'student' END AS counterpart_role,
    COALESCE(NULLIF(p.full_name, ''), CASE WHEN (SELECT auth.uid()) = b.student_id THEN 'Verified Mentor' ELSE 'DreamX Candidate' END) AS full_name,
    p.avatar_url,
    mp.headline,
    COALESCE(NULLIF(mp.verified_company, ''), mp.current_employer) AS employer,
    mp.job_title,
    mp.slug,
    mp.verification_status,
    CASE
      WHEN (SELECT auth.uid()) = b.student_id THEN COALESCE(NULLIF(mp.linkedin_url, ''), p.linkedin_url)
      ELSE COALESCE(NULLIF(sp.linkedin_url, ''), p.linkedin_url)
    END AS linkedin_url,
    CASE
      WHEN (SELECT auth.uid()) = b.student_id THEN NULLIF(p.github_url, '')
      ELSE COALESCE(NULLIF(sp.github_url, ''), p.github_url)
    END AS github_url,
    CASE
      WHEN (SELECT auth.uid()) = b.student_id THEN NULL
      WHEN COALESCE(sp.portfolio_not_applicable, false) THEN NULL
      ELSE NULLIF(sp.portfolio_url, '')
    END AS portfolio_url,
    CASE
      WHEN (SELECT auth.uid()) = b.student_id THEN false
      ELSE (
        NULLIF(trim(COALESCE(b.candidate_resume_url, '')), '') IS NOT NULL
        OR (
          NULLIF(trim(COALESCE(sp.resume_url, '')), '') IS NOT NULL
          AND COALESCE((sp.privacy_settings->>'share_resume_with_booked_mentors')::BOOLEAN, true)
        )
      )
    END AS has_resume,
    COALESCE(NULLIF(sp.target_role, ''), NULLIF(p.target_role, '')) AS target_role,
    NULLIF(sp.target_domain, '') AS target_domain,
    NULLIF(sp.career_stage, '') AS career_stage
  FROM public.bookings b
  LEFT JOIN public.profiles p
    ON p.id = CASE WHEN (SELECT auth.uid()) = b.student_id THEN b.mentor_id ELSE b.student_id END
  LEFT JOIN public.mentor_profiles mp
    ON mp.id = b.mentor_id
  LEFT JOIN public.student_profiles sp
    ON sp.id = b.student_id
  WHERE (
      (SELECT auth.uid()) = b.student_id
      OR (SELECT auth.uid()) = b.mentor_id
      OR (SELECT public.is_admin_user())
    )
    AND (p_booking_ids IS NULL OR b.id = ANY(p_booking_ids));
$$;

REVOKE ALL ON FUNCTION public.get_booking_counterpart_profiles(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_booking_counterpart_profiles(UUID[]) TO authenticated, service_role;

-- Update claim_booking_slot to inherit student_profiles.resume_url when share_resume_with_booked_mentors is true
CREATE OR REPLACE FUNCTION public.claim_booking_slot(
  p_student_id UUID,
  p_mentor_id UUID,
  p_service_code public.service_code,
  p_slot_id UUID,
  p_session_start TIMESTAMPTZ,
  p_session_end TIMESTAMPTZ,
  p_amount_paise BIGINT,
  p_pre_session_notes TEXT DEFAULT NULL,
  p_resume_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_mentor RECORD;
  v_svc RECORD;
  v_blocked BOOLEAN := false;
  v_conflict_booking_id UUID;
  v_conflict_status public.booking_status;
  v_conflict_hold_expires TIMESTAMPTZ;
  v_booking_ref TEXT;
  v_new_booking_id UUID;
  v_hold_expiry TIMESTAMPTZ;
  v_pricing JSONB;
  v_server_amount_paise BIGINT;
  v_effective_resume_url TEXT;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_student_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch on booking claim.';
  END IF;

  IF p_student_id = p_mentor_id THEN
    RAISE EXCEPTION 'Mentors cannot book sessions with themselves.';
  END IF;

  IF p_session_start <= timezone('utc'::text, now()) THEN
    RAISE EXCEPTION 'SLOT_INVALID: Session start must be in the future.';
  END IF;

  IF p_session_end <= p_session_start THEN
    RAISE EXCEPTION 'SLOT_INVALID: Session end must be after start.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('dreamx_mentor_claim_' || p_mentor_id::text));

  SELECT verification_status, account_status, is_accepting_direct_bookings, is_published
  INTO v_mentor
  FROM public.mentor_profiles WHERE id = p_mentor_id FOR SHARE;

  IF v_mentor IS NULL
     OR v_mentor.verification_status != 'approved'
     OR v_mentor.account_status != 'active'
     OR NOT v_mentor.is_published
     OR NOT v_mentor.is_accepting_direct_bookings THEN
    RAISE EXCEPTION 'Booking Prohibited: Mentor is not currently published and active.';
  END IF;

  SELECT status, active_for_bookings, direct_booking_enabled INTO v_svc
  FROM public.mentor_service_approvals
  WHERE mentor_id = p_mentor_id AND service_code = p_service_code;

  IF v_svc IS NULL OR v_svc.status != 'approved' OR NOT v_svc.active_for_bookings OR NOT v_svc.direct_booking_enabled THEN
    RAISE EXCEPTION 'Service Not Authorized: Mentor is not active for service %.', p_service_code;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.mentor_availability_exceptions
    WHERE mentor_id = p_mentor_id
      AND exception_date = (p_session_start AT TIME ZONE 'Asia/Kolkata')::DATE
      AND exception_type IN ('blocked', 'unavailable')
  ) INTO v_blocked;

  IF v_blocked THEN
    RAISE EXCEPTION 'SLOT_UNAVAILABLE: Mentor has marked this date as unavailable.';
  END IF;

  SELECT id, status, hold_expires_at INTO v_conflict_booking_id, v_conflict_status, v_conflict_hold_expires
  FROM public.bookings
  WHERE mentor_id = p_mentor_id
    AND status IN ('held', 'confirmed', 'in_progress')
    AND (session_start, session_end) OVERLAPS (p_session_start, p_session_end)
  ORDER BY created_at DESC LIMIT 1 FOR UPDATE;

  IF v_conflict_booking_id IS NOT NULL THEN
    IF v_conflict_status = 'held' AND v_conflict_hold_expires < timezone('utc'::text, now()) THEN
      UPDATE public.bookings SET status = 'cancelled', updated_at = timezone('utc'::text, now()) WHERE id = v_conflict_booking_id;
    ELSE
      RAISE EXCEPTION 'SLOT_ALREADY_HELD_OR_BOOKED: This window is already reserved by another candidate.';
    END IF;
  END IF;

  SELECT CASE
    WHEN COALESCE((sp.privacy_settings->>'share_resume_with_booked_mentors')::BOOLEAN, true)
    THEN COALESCE(NULLIF(trim(COALESCE(p_resume_url, '')), ''), NULLIF(trim(COALESCE(sp.resume_url, '')), ''))
    ELSE NULLIF(trim(COALESCE(p_resume_url, '')), '')
  END
  INTO v_effective_resume_url
  FROM public.student_profiles sp
  WHERE sp.id = p_student_id;

  v_effective_resume_url := COALESCE(v_effective_resume_url, NULLIF(trim(COALESCE(p_resume_url, '')), ''));

  v_pricing := public.calculate_mentor_service_checkout_price(p_student_id, p_service_code, false, NULL, p_mentor_id);
  v_server_amount_paise := COALESCE((v_pricing->>'final_amount_paise')::BIGINT, p_amount_paise);

  v_booking_ref := 'DX-BK-' || UPPER(SUBSTRING(MD5(gen_random_uuid()::text) FROM 1 FOR 8));
  v_hold_expiry := timezone('utc'::text, now()) + INTERVAL '10 minutes';

  INSERT INTO public.bookings (
    booking_ref, student_id, mentor_id, service_code, slot_id,
    session_start, session_end, duration_minutes, amount_paise,
    status, payment_status, hold_expires_at, pre_session_notes, candidate_resume_url
  ) VALUES (
    v_booking_ref, p_student_id, p_mentor_id, p_service_code, p_slot_id,
    p_session_start, p_session_end,
    ROUND(EXTRACT(EPOCH FROM (p_session_end - p_session_start)) / 60)::INTEGER,
    v_server_amount_paise, 'held', 'unpaid', v_hold_expiry, p_pre_session_notes, v_effective_resume_url
  ) RETURNING id INTO v_new_booking_id;

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', v_new_booking_id,
    'booking_ref', v_booking_ref,
    'status', 'held',
    'hold_expires_at', v_hold_expiry,
    'amount_paise', v_server_amount_paise
  );
END;
$$;

-- Update create_smart_match_request to auto-attach student_profiles.resume_url when p_resume_url is omitted
CREATE OR REPLACE FUNCTION public.create_smart_match_request(
  p_student_id uuid,
  p_service_code service_code,
  p_amount_paise bigint,
  p_preferred_windows jsonb DEFAULT '[]'::jsonb,
  p_target_role text DEFAULT NULL::text,
  p_pre_session_notes text DEFAULT NULL::text,
  p_resume_url text DEFAULT NULL::text,
  p_payment_reference text DEFAULT NULL::text,
  p_pricing_mode text DEFAULT 'fixed'::text,
  p_catalog_price_paise bigint DEFAULT NULL::bigint,
  p_issue_summary text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_req_ref TEXT;
    v_new_req_id UUID;
    v_eligible_mentor RECORD;
    v_dispatched_count INTEGER := 0;
    v_pricing_mode TEXT := COALESCE(NULLIF(trim(COALESCE(p_pricing_mode, '')), ''), 'fixed');
    v_clean_issue TEXT := NULLIF(trim(COALESCE(p_issue_summary, '')), '');
    v_clean_notes TEXT := COALESCE(NULLIF(trim(COALESCE(p_pre_session_notes, '')), ''), v_clean_issue);
    v_catalog_paise BIGINT := p_catalog_price_paise;
    v_effective_resume_url TEXT;
BEGIN
    IF v_pricing_mode NOT IN ('fixed', 'custom_offer') THEN
        RAISE EXCEPTION 'Invalid Smart Match pricing mode: %', v_pricing_mode;
    END IF;

    IF v_catalog_paise IS NULL OR v_catalog_paise <= 0 THEN
        SELECT list_paise INTO v_catalog_paise FROM public.services WHERE code = p_service_code;
    END IF;

    IF v_pricing_mode = 'custom_offer' THEN
        IF p_amount_paise IS NULL OR p_amount_paise < 19900 THEN
            RAISE EXCEPTION 'CUSTOM_OFFER_BELOW_FLOOR: Minimum custom Smart Match offer is INR 199 (19900 paise).';
        END IF;
        IF COALESCE(v_clean_issue, v_clean_notes) IS NULL THEN
            RAISE EXCEPTION 'ISSUE_SUMMARY_REQUIRED: Please describe the specific issue you are facing.';
        END IF;
    END IF;

    SELECT CASE
      WHEN COALESCE((sp.privacy_settings->>'share_resume_with_booked_mentors')::BOOLEAN, true)
      THEN COALESCE(NULLIF(trim(COALESCE(p_resume_url, '')), ''), NULLIF(trim(COALESCE(sp.resume_url, '')), ''))
      ELSE NULLIF(trim(COALESCE(p_resume_url, '')), '')
    END
    INTO v_effective_resume_url
    FROM public.student_profiles sp
    WHERE sp.id = p_student_id;

    v_effective_resume_url := COALESCE(v_effective_resume_url, NULLIF(trim(COALESCE(p_resume_url, '')), ''));

    v_req_ref := 'REQ-' || UPPER(SUBSTRING(MD5(gen_random_uuid()::text) FROM 1 FOR 6));

    INSERT INTO public.smart_match_requests (
        request_ref,
        student_id,
        service_code,
        amount_paise,
        pricing_mode,
        catalog_price_paise,
        issue_summary,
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
        v_pricing_mode,
        v_catalog_paise,
        COALESCE(v_clean_issue, v_clean_notes),
        p_preferred_windows,
        p_target_role,
        v_clean_notes,
        v_effective_resume_url,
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
            'pricing_mode', v_pricing_mode,
            'offered_amount_paise', p_amount_paise,
            'catalog_price_paise', v_catalog_paise,
            'dispatched_count', v_dispatched_count,
            'payment_reference', p_payment_reference,
            'timeout_at', timezone('utc'::text, now()) + INTERVAL '2 hours'
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'request_id', v_new_req_id,
        'request_ref', v_req_ref,
        'pricing_mode', v_pricing_mode,
        'amount_paise', p_amount_paise,
        'wave', 1,
        'dispatched_mentors', v_dispatched_count,
        'timeout_at', timezone('utc'::text, now()) + INTERVAL '2 hours'
    );
END;
$function$;

-- Update accept_smart_match_offer to resolve student_profiles.resume_url fallback & same-day default (+1h instead of +1 day)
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
  v_effective_resume_url TEXT;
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
  v_start := COALESCE(p_session_start, timezone('utc'::text, now()) + INTERVAL '1 hour');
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

  SELECT CASE
    WHEN COALESCE((sp.privacy_settings->>'share_resume_with_booked_mentors')::BOOLEAN, true)
    THEN COALESCE(NULLIF(trim(COALESCE(v_req.resume_url, '')), ''), NULLIF(trim(COALESCE(sp.resume_url, '')), ''))
    ELSE NULLIF(trim(COALESCE(v_req.resume_url, '')), '')
  END
  INTO v_effective_resume_url
  FROM public.student_profiles sp
  WHERE sp.id = v_req.student_id;

  v_effective_resume_url := COALESCE(v_effective_resume_url, NULLIF(trim(COALESCE(v_req.resume_url, '')), ''));

  IF COALESCE(v_req.pricing_mode, 'fixed') = 'custom_offer' THEN
    v_gross_paise := v_req.amount_paise;
    v_mentor_net_paise := ROUND(v_req.amount_paise * 0.80);
    v_platform_fee_paise := GREATEST(0, v_req.amount_paise - v_mentor_net_paise);
  ELSE
    v_settlement := public.compute_authoritative_mentor_settlement(p_mentor_id, v_req.service_code, v_req.amount_paise);
    v_gross_paise := (v_settlement->>'gross_paise')::BIGINT;
    v_mentor_net_paise := (v_settlement->>'mentor_net_paise')::BIGINT;
    v_platform_fee_paise := (v_settlement->>'platform_fee_paise')::BIGINT;
  END IF;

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
    COALESCE(NULLIF(trim(COALESCE(v_req.issue_summary, '')), ''), v_req.pre_session_notes),
    v_effective_resume_url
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
