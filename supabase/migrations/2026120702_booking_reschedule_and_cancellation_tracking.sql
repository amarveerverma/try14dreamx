-- Add booking reschedule tracking, cancellation attribution/outcome, mentor cancellation counter increment, and atomic reschedule_booking_slot RPC

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS reschedule_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rescheduled_at timestamptz,
  ADD COLUMN IF NOT EXISTS original_session_start timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_by_role text,
  ADD COLUMN IF NOT EXISTS cancellation_outcome text,
  ADD COLUMN IF NOT EXISTS cancellation_reason text;

CREATE OR REPLACE FUNCTION public.apply_booking_cancellation_policy(
  p_booking_id uuid,
  p_cancelling_user_id uuid,
  p_reason text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_booking RECORD;
    v_cancelling_user RECORD;
    v_now TIMESTAMPTZ := timezone('utc'::text, now());
    v_hours_until_start NUMERIC;
    v_refund_id UUID;
    v_refund_ref TEXT;
    v_is_student BOOLEAN;
    v_is_mentor BOOLEAN;
    v_is_admin BOOLEAN;
    v_eligible_refund_paise BIGINT := 0;
    v_outcome TEXT;
    v_actor_role TEXT;
    v_requires_student_choice BOOLEAN := false;
BEGIN
    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id
    FOR UPDATE;

    IF v_booking.id IS NULL THEN
        RAISE EXCEPTION 'Booking not found.';
    END IF;

    IF v_booking.status IN ('completed', 'cancelled', 'refunded') THEN
        RAISE EXCEPTION 'Booking cannot be cancelled in its current status: %', v_booking.status;
    END IF;

    SELECT * INTO v_cancelling_user
    FROM public.profiles
    WHERE id = p_cancelling_user_id;

    v_is_student := (p_cancelling_user_id = v_booking.student_id);
    v_is_mentor := (p_cancelling_user_id = v_booking.mentor_id);
    v_is_admin := (v_cancelling_user.role = 'admin');

    IF NOT (v_is_student OR v_is_mentor OR v_is_admin) THEN
        RAISE EXCEPTION 'Unauthorized: Only the candidate, the mentor, or an administrator can cancel this booking.';
    END IF;

    v_hours_until_start := EXTRACT(EPOCH FROM (v_booking.session_start - v_now)) / 3600.0;

    IF v_is_student THEN
        v_actor_role := 'student';
        IF v_hours_until_start >= 1.0 THEN
            v_eligible_refund_paise := v_booking.amount_paise;
            v_outcome := 'student_cancelled_full_refund';

            v_refund_ref := 'RFD-' || UPPER(SUBSTRING(MD5(gen_random_uuid()::text) FROM 1 FOR 8));
            INSERT INTO public.refunds (
                booking_id,
                amount_paise,
                reason,
                status,
                idempotency_key
            ) VALUES (
                p_booking_id,
                v_eligible_refund_paise,
                COALESCE(p_reason, 'Student cancelled at least 1 hour prior to session.'),
                'initiated',
                'IDEMP-RFD-' || v_refund_ref
            ) RETURNING id INTO v_refund_id;

            UPDATE public.bookings
            SET status = 'cancelled',
                payment_status = 'refunded',
                cancelled_by_role = v_actor_role,
                cancellation_outcome = v_outcome,
                cancellation_reason = COALESCE(p_reason, 'Cancelled by student >= 1h before session'),
                updated_at = v_now
            WHERE id = p_booking_id;

            UPDATE public.mentor_settlements
            SET payout_status = 'forfeited',
                updated_at = v_now
            WHERE booking_id = p_booking_id;

            PERFORM public.create_system_notification(
              v_booking.mentor_id,
              'Booking Cancelled by Candidate (' || v_booking.booking_ref || ')',
              'The student cancelled >= 1 hour before start. This slot is now open again.',
              'cancellation',
              'booking_cancel_mentor_' || p_booking_id::text
            );

        ELSE
            v_eligible_refund_paise := 0;
            v_outcome := 'student_cancelled_late_no_refund';

            UPDATE public.bookings
            SET status = 'cancelled',
                cancelled_by_role = v_actor_role,
                cancellation_outcome = v_outcome,
                cancellation_reason = COALESCE(p_reason, 'Late student cancellation (< 1h before session)'),
                updated_at = v_now
            WHERE id = p_booking_id;

            UPDATE public.mentor_settlements
            SET payout_status = 'eligible_for_payout',
                updated_at = v_now
            WHERE booking_id = p_booking_id;
        END IF;

    ELSIF v_is_mentor THEN
        v_actor_role := 'mentor';
        v_outcome := 'mentor_cancelled_choice_pending';
        v_requires_student_choice := true;

        UPDATE public.bookings
        SET status = 'cancelled',
            cancelled_by_role = v_actor_role,
            cancellation_outcome = v_outcome,
            cancellation_reason = COALESCE(p_reason, 'Cancelled by mentor'),
            updated_at = v_now
        WHERE id = p_booking_id;

        UPDATE public.mentor_settlements
        SET payout_status = 'forfeited',
            updated_at = v_now
        WHERE booking_id = p_booking_id;

        PERFORM set_config('app.trusted_rpc', 'true', true);
        UPDATE public.mentor_profiles
        SET cancellation_count = COALESCE(cancellation_count, 0) + 1,
            updated_at = v_now
        WHERE id = v_booking.mentor_id;

        INSERT INTO public.notifications (
            user_id,
            title,
            body,
            type
        ) VALUES (
            v_booking.student_id,
            'Mentor Cancelled: Choose Refund or Reschedule',
            'Your mentor had to cancel ' || v_booking.booking_ref || '. Choose an open reschedule slot or a 100% Razorpay refund in My Bookings.',
            'cancellation'
        );

    ELSE
        v_actor_role := 'admin';
        v_eligible_refund_paise := v_booking.amount_paise;
        v_outcome := 'admin_cancelled_full_refund';

        v_refund_ref := 'RFD-' || UPPER(SUBSTRING(MD5(gen_random_uuid()::text) FROM 1 FOR 8));
        INSERT INTO public.refunds (
            booking_id,
            amount_paise,
            reason,
            status,
            idempotency_key
        ) VALUES (
            p_booking_id,
            v_eligible_refund_paise,
            COALESCE(p_reason, 'Administrative operational cancellation.'),
            'initiated',
            'IDEMP-RFD-' || v_refund_ref
        ) RETURNING id INTO v_refund_id;

        UPDATE public.bookings
        SET status = 'cancelled',
            payment_status = 'refunded',
            cancelled_by_role = v_actor_role,
            cancellation_outcome = v_outcome,
            cancellation_reason = COALESCE(p_reason, 'Cancelled by administrator'),
            updated_at = v_now
        WHERE id = p_booking_id;

        UPDATE public.mentor_settlements
        SET payout_status = 'forfeited',
            updated_at = v_now
        WHERE booking_id = p_booking_id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'booking_id', p_booking_id,
        'outcome', v_outcome,
        'cancelled_by_role', v_actor_role,
        'hours_until_start', ROUND(v_hours_until_start, 2),
        'refund_id', v_refund_id,
        'refund_paise', v_eligible_refund_paise,
        'requires_student_choice', v_requires_student_choice,
        'message', CASE
            WHEN v_outcome = 'student_cancelled_full_refund' THEN 'Booking cancelled >= 1 hour before session. Full refund initiated.'
            WHEN v_outcome = 'student_cancelled_late_no_refund' THEN 'Booking cancelled < 1 hour before session. No automatic refund per policy.'
            WHEN v_outcome = 'mentor_cancelled_choice_pending' THEN 'Mentor cancelled. Student chooses 100% refund or free reschedule.'
            ELSE 'Booking cancelled by administration.'
        END
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.execute_student_cancellation_choice(
  p_booking_id uuid,
  p_student_id uuid,
  p_choice text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_booking RECORD;
    v_refund_id UUID;
    v_refund_ref TEXT;
BEGIN
    SELECT * INTO v_booking
    FROM public.bookings
    WHERE id = p_booking_id AND student_id = p_student_id
    FOR UPDATE;

    IF v_booking.id IS NULL THEN
        RAISE EXCEPTION 'Booking not found or not owned by student.';
    END IF;

    IF v_booking.status != 'cancelled' THEN
        RAISE EXCEPTION 'Booking is not cancelled (Current status: %).', v_booking.status;
    END IF;

    IF p_choice = 'refund' THEN
        SELECT id INTO v_refund_id FROM public.refunds WHERE booking_id = p_booking_id LIMIT 1;
        IF v_refund_id IS NULL THEN
            v_refund_ref := 'RFD-CH-' || UPPER(SUBSTRING(MD5(gen_random_uuid()::text) FROM 1 FOR 8));
            INSERT INTO public.refunds (
                booking_id,
                amount_paise,
                reason,
                status,
                idempotency_key
            ) VALUES (
                p_booking_id,
                v_booking.amount_paise,
                'Student opted for 100% full refund following mentor cancellation.',
                'initiated',
                'IDEMP-' || v_refund_ref
            ) RETURNING id INTO v_refund_id;
        END IF;

        UPDATE public.bookings
        SET payment_status = 'refunded',
            cancellation_outcome = 'mentor_cancelled_refunded',
            updated_at = timezone('utc'::text, now())
        WHERE id = p_booking_id;

        RETURN jsonb_build_object(
            'success', true,
            'choice', 'refund',
            'refund_id', v_refund_id,
            'amount_paise', v_booking.amount_paise,
            'message', 'Full 100% refund initiated to original payment source.'
        );

    ELSIF p_choice = 'reschedule_credit' THEN
        UPDATE public.bookings
        SET cancellation_outcome = 'mentor_cancelled_reschedule_credit',
            updated_at = timezone('utc'::text, now())
        WHERE id = p_booking_id;

        RETURN jsonb_build_object(
            'success', true,
            'choice', 'reschedule_credit',
            'service_code', v_booking.service_code,
            'message', 'Reschedule credit activated. Pick another open slot anytime.'
        );
    ELSE
        RAISE EXCEPTION 'Invalid choice: must be "refund" or "reschedule_credit".';
    END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.reschedule_booking_slot(
  p_booking_id uuid,
  p_student_id uuid,
  p_new_session_start timestamptz,
  p_new_session_end timestamptz,
  p_new_slot_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_booking RECORD;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_hours_until NUMERIC;
  v_overlap_id UUID;
  v_is_mentor_cancel_recovery BOOLEAN := false;
  v_prev_start TIMESTAMPTZ;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_student_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch.';
  END IF;

  IF p_new_session_start <= v_now + INTERVAL '30 minutes' THEN
    RAISE EXCEPTION 'Selected reschedule slot must be at least 30 minutes in the future.';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id AND student_id = p_student_id
  FOR UPDATE;

  IF v_booking IS NULL THEN
    RAISE EXCEPTION 'Booking not found or not owned by student.';
  END IF;

  v_is_mentor_cancel_recovery := (
    v_booking.status = 'cancelled'
    AND v_booking.cancelled_by_role = 'mentor'
    AND COALESCE(v_booking.cancellation_outcome, 'mentor_cancelled_choice_pending') IN ('mentor_cancelled_choice_pending', 'mentor_cancelled_reschedule_credit')
  );

  IF NOT v_is_mentor_cancel_recovery THEN
    IF v_booking.status != 'confirmed' OR v_booking.payment_status != 'captured' THEN
      RAISE EXCEPTION 'Only confirmed paid bookings can be rescheduled.';
    END IF;
    IF COALESCE(v_booking.reschedule_count, 0) >= 1 THEN
      RAISE EXCEPTION 'Reschedule limit reached: each booking allows 1 free reschedule.';
    END IF;
    v_hours_until := EXTRACT(EPOCH FROM (v_booking.session_start - v_now)) / 3600.0;
    IF v_hours_until < 1.0 THEN
      RAISE EXCEPTION 'Self-service rescheduling is closed within 1 hour of session start.';
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('dreamx_mentor_claim_' || v_booking.mentor_id::text));

  SELECT id INTO v_overlap_id
  FROM public.bookings
  WHERE id != p_booking_id
    AND mentor_id = v_booking.mentor_id
    AND status IN ('held', 'confirmed', 'in_progress')
    AND (status != 'held' OR hold_expires_at IS NULL OR hold_expires_at >= v_now)
    AND (session_start, session_end) OVERLAPS (p_new_session_start, p_new_session_end)
  LIMIT 1;

  IF v_overlap_id IS NOT NULL THEN
    RAISE EXCEPTION 'SLOT_ALREADY_HELD_OR_BOOKED: This slot was just booked by another candidate.';
  END IF;

  v_prev_start := COALESCE(v_booking.original_session_start, v_booking.session_start);

  UPDATE public.bookings
  SET slot_id = COALESCE(p_new_slot_id, slot_id),
      session_start = p_new_session_start,
      session_end = p_new_session_end,
      status = 'confirmed',
      original_session_start = v_prev_start,
      reschedule_count = CASE WHEN v_is_mentor_cancel_recovery THEN COALESCE(v_booking.reschedule_count, 0) ELSE COALESCE(v_booking.reschedule_count, 0) + 1 END,
      rescheduled_at = v_now,
      cancellation_outcome = CASE WHEN v_is_mentor_cancel_recovery THEN 'mentor_cancelled_rescheduled' ELSE 'student_rescheduled' END,
      updated_at = v_now
  WHERE id = p_booking_id;

  IF v_is_mentor_cancel_recovery THEN
    UPDATE public.mentor_settlements
    SET payout_status = 'in_escrow',
        updated_at = v_now
    WHERE booking_id = p_booking_id AND payout_status = 'forfeited';
  END IF;

  PERFORM public.create_system_notification(
    v_booking.student_id,
    'Session Rescheduled (' || v_booking.booking_ref || ')',
    'Your session moved cleanly to ' || to_char(p_new_session_start AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY HH24:MI') || ' IST with ₹0 fee.',
    'booking',
    'reschedule_student_' || p_booking_id::text || '_' || EXTRACT(EPOCH FROM v_now)::text
  );

  PERFORM public.create_system_notification(
    v_booking.mentor_id,
    'Candidate Rescheduled Session (' || v_booking.booking_ref || ')',
    'Booking ' || v_booking.booking_ref || ' moved to ' || to_char(p_new_session_start AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY HH24:MI') || ' IST.',
    'booking',
    'reschedule_mentor_' || p_booking_id::text || '_' || EXTRACT(EPOCH FROM v_now)::text
  );

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', p_booking_id,
    'booking_ref', v_booking.booking_ref,
    'new_session_start', p_new_session_start,
    'new_session_end', p_new_session_end,
    'rescheduled_at', v_now
  );
END;
$function$;
