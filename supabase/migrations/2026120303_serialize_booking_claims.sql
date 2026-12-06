-- Serialize concurrent direct booking slot claims and smart-match offer acceptances per mentor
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
    v_server_amount_paise, 'held', 'unpaid', v_hold_expiry, p_pre_session_notes, p_resume_url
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
AS $$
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
    'confirmed', 'captured', 'SMART_MATCH_ESCROW_' || v_req.request_ref,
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
$$;
