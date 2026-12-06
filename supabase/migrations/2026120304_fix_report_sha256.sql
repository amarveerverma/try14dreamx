-- Replace pgcrypto DIGEST() with Postgres built-in sha256(convert_to(..., 'UTF8')) so search_path=public,pg_temp succeeds reliably
CREATE OR REPLACE FUNCTION public.submit_structured_session_report(
  p_booking_id UUID,
  p_mentor_id UUID,
  p_rubric_scores JSONB,
  p_summary_notes TEXT,
  p_strengths TEXT[] DEFAULT '{}'::text[],
  p_growth_areas TEXT[] DEFAULT '{}'::text[],
  p_action_items JSONB DEFAULT '[]'::jsonb,
  p_deliverable_pdf_url TEXT DEFAULT NULL,
  p_deliverable_sha256 TEXT DEFAULT NULL,
  p_template_key TEXT DEFAULT NULL,
  p_structured_sections JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_booking RECORD;
  v_prev_version INTEGER := 0;
  v_new_version INTEGER := 1;
  v_sla_deadline TIMESTAMPTZ;
  v_is_late BOOLEAN := FALSE;
  v_new_report_id UUID;
  v_sha256 TEXT;
  v_item JSONB;
  v_task_title TEXT;
  v_proposed_count INTEGER := 0;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_mentor_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch submitting report.';
  END IF;

  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF v_booking IS NULL THEN
    RAISE EXCEPTION 'Booking not found.';
  END IF;

  IF v_booking.mentor_id != p_mentor_id THEN
    RAISE EXCEPTION 'Unauthorized: Only the assigned mentor can submit reports for this session.';
  END IF;

  v_sla_deadline := v_booking.session_end + INTERVAL '48 hours';
  IF timezone('utc'::text, now()) > v_sla_deadline THEN
    v_is_late := TRUE;
  END IF;

  SELECT COALESCE(MAX(version), 0) INTO v_prev_version
  FROM public.session_reports
  WHERE booking_id = p_booking_id AND report_status != 'draft';

  IF v_prev_version > 0 THEN
    v_new_version := v_prev_version + 1;
    UPDATE public.session_reports
    SET is_latest = FALSE, updated_at = timezone('utc'::text, now())
    WHERE booking_id = p_booking_id AND report_status != 'draft';
  END IF;

  v_sha256 := COALESCE(
    p_deliverable_sha256,
    '0x' || ENCODE(sha256(convert_to(p_booking_id::TEXT || v_new_version::TEXT || timezone('utc'::text, now())::TEXT, 'UTF8')), 'hex')
  );

  UPDATE public.session_reports
  SET version = v_new_version,
      is_latest = TRUE,
      rubric_scores = p_rubric_scores,
      summary_notes = p_summary_notes,
      strengths = p_strengths,
      growth_areas = p_growth_areas,
      action_items = COALESCE(p_action_items, '[]'::jsonb),
      deliverable_pdf_url = p_deliverable_pdf_url,
      deliverable_sha256 = v_sha256,
      sla_deadline_at = v_sla_deadline,
      submitted_at = timezone('utc'::text, now()),
      is_late = v_is_late,
      report_status = 'submitted',
      template_key = p_template_key,
      structured_sections = COALESCE(p_structured_sections, '{}'::jsonb),
      updated_at = timezone('utc'::text, now())
  WHERE id = (
    SELECT id FROM public.session_reports
    WHERE booking_id = p_booking_id AND mentor_id = p_mentor_id AND report_status = 'draft'
    ORDER BY updated_at DESC
    LIMIT 1
  )
  RETURNING id INTO v_new_report_id;

  IF v_new_report_id IS NULL THEN
    INSERT INTO public.session_reports (
      booking_id, mentor_id, student_id, service_code, version, is_latest,
      rubric_scores, summary_notes, strengths, growth_areas, action_items,
      deliverable_pdf_url, deliverable_sha256, sla_deadline_at, submitted_at, is_late,
      report_status, template_key, structured_sections
    ) VALUES (
      p_booking_id, p_mentor_id, v_booking.student_id, v_booking.service_code, v_new_version, TRUE,
      p_rubric_scores, p_summary_notes, p_strengths, p_growth_areas, COALESCE(p_action_items, '[]'::jsonb),
      p_deliverable_pdf_url, v_sha256, v_sla_deadline, timezone('utc'::text, now()), v_is_late,
      'submitted', p_template_key, COALESCE(p_structured_sections, '{}'::jsonb)
    ) RETURNING id INTO v_new_report_id;
  END IF;

  UPDATE public.bookings
  SET status = 'completed', updated_at = timezone('utc'::text, now())
  WHERE id = p_booking_id;

  IF NOT v_is_late THEN
    UPDATE public.mentor_settlements
    SET payout_status = 'eligible_for_payout', updated_at = timezone('utc'::text, now())
    WHERE booking_id = p_booking_id AND payout_status = 'in_escrow';
  ELSE
    INSERT INTO public.audit_logs (
      actor_id, action, target_type, target_id, reason_code, metadata
    ) VALUES (
      p_mentor_id, 'SLA_BREACH_LATE_REPORT', 'session_report', v_new_report_id::TEXT, 'REPORT_SUBMITTED_AFTER_48H',
      jsonb_build_object('booking_id', p_booking_id, 'sla_deadline', v_sla_deadline, 'submitted_at', timezone('utc'::text, now()))
    );
  END IF;

  IF p_action_items IS NOT NULL AND jsonb_typeof(p_action_items) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_action_items) LOOP
      v_task_title := COALESCE(
        NULLIF(trim(v_item->>'task'), ''),
        NULLIF(trim(v_item->>'title'), ''),
        NULLIF(trim(v_item #>> '{}'), '')
      );
      IF v_task_title IS NOT NULL AND v_task_title != '' AND left(v_task_title, 1) != '{' THEN
        INSERT INTO public.career_journey_tasks (
          user_id, title, description, category, source_type,
          source_booking_id, source_report_id, service_code, status, priority, metadata
        ) VALUES (
          v_booking.student_id,
          v_task_title,
          COALESCE(NULLIF(trim(v_item->>'owner'), ''), 'Mentor recommendation')
            || CASE WHEN NULLIF(trim(v_item->>'due_in'), '') IS NOT NULL THEN ' • Target: ' || trim(v_item->>'due_in') ELSE '' END,
          'action_item',
          'mentor_report',
          p_booking_id,
          v_new_report_id,
          v_booking.service_code,
          'proposed',
          'high',
          v_item
        );
        v_proposed_count := v_proposed_count + 1;
      END IF;
    END LOOP;
  END IF;

  PERFORM public.create_system_notification(
    v_booking.student_id,
    'Deliverable Report Ready (' || v_booking.booking_ref || ')',
    'Your mentor submitted your structured report and ' || v_proposed_count::text || ' proposed Career Journey actions to review.',
    'report',
    'report_submitted_' || v_new_report_id::text
  );

  RETURN jsonb_build_object(
    'success', true,
    'report_id', v_new_report_id,
    'booking_id', p_booking_id,
    'version', v_new_version,
    'is_late', v_is_late,
    'sha256', v_sha256,
    'escrow_unlocked', NOT v_is_late,
    'proposed_tasks_count', v_proposed_count
  );
END;
$$;
