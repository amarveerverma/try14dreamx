-- Phase 1: Hire/No-Hire Verdicts, Blind Feedback Isolation, Zero-Waste Pre-Session Briefs,
-- 8-Criteria Mentor Quality & Fairness Snapshots, and Optional AI Report Co-Pilot Auditing

-- 1. Extend session_reports with structured Verdict, Evidence Weaknesses, and AI Co-Pilot Audit columns
ALTER TABLE public.session_reports
  ADD COLUMN IF NOT EXISTS verdict TEXT CHECK (verdict IS NULL OR verdict IN ('strong_hire', 'lean_hire', 'not_ready')),
  ADD COLUMN IF NOT EXISTS verdict_rationale TEXT,
  ADD COLUMN IF NOT EXISTS strengths_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS weaknesses_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS ai_check_used BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ai_quality_audit JSONB,
  ADD COLUMN IF NOT EXISTS ai_overrides_json JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. Extend session_feedback for blind two-way hold + verdict-decoupled experience metrics
ALTER TABLE public.session_feedback
  ADD COLUMN IF NOT EXISTS is_blind_released BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS behaviour_rating NUMERIC(3, 2) CHECK (behaviour_rating IS NULL OR (behaviour_rating >= 1 AND behaviour_rating <= 5)),
  ADD COLUMN IF NOT EXISTS clarity_rating NUMERIC(3, 2) CHECK (clarity_rating IS NULL OR (clarity_rating >= 1 AND clarity_rating <= 5)),
  ADD COLUMN IF NOT EXISTS disagreement_note TEXT;

-- Backfill blind release flag for existing reports already submitted
UPDATE public.session_feedback sf
SET is_blind_released = TRUE
WHERE EXISTS (
  SELECT 1
  FROM public.session_reports sr
  WHERE sr.booking_id = sf.booking_id
    AND sr.report_status = 'submitted'
);

-- Replace broad session_feedback SELECT/ALL policy with strict blind-isolated RLS
DROP POLICY IF EXISTS "Students view and insert own feedback" ON public.session_feedback;

CREATE POLICY "Students view own feedback"
  ON public.session_feedback FOR SELECT
  TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR (SELECT public.is_admin_user())
  );

CREATE POLICY "Mentors view blind-released feedback"
  ON public.session_feedback FOR SELECT
  TO authenticated
  USING (
    mentor_id = (SELECT auth.uid())
    AND is_blind_released = TRUE
  );

CREATE POLICY "Students insert own feedback"
  ON public.session_feedback FOR INSERT
  TO authenticated
  WITH CHECK (student_id = (SELECT auth.uid()));

CREATE POLICY "Students update own feedback"
  ON public.session_feedback FOR UPDATE
  TO authenticated
  USING (student_id = (SELECT auth.uid()))
  WITH CHECK (student_id = (SELECT auth.uid()));

-- 3. Zero-Waste Pre-Session Brief table
CREATE TABLE IF NOT EXISTS public.booking_prep_briefs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  service_code public.service_code NOT NULL,
  target_role TEXT NOT NULL DEFAULT '',
  shared_artifact_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  top_questions TEXT[] NOT NULL DEFAULT '{}'::text[],
  service_specific_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'exception_approved')),
  exception_reason TEXT,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_booking_prep_briefs_student ON public.booking_prep_briefs(student_id);

ALTER TABLE public.booking_prep_briefs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.booking_prep_briefs FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.booking_prep_briefs TO authenticated;

CREATE POLICY "Participants view booking prep briefs"
  ON public.booking_prep_briefs FOR SELECT
  TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_prep_briefs.booking_id
        AND b.mentor_id = (SELECT auth.uid())
    )
    OR (SELECT public.is_admin_user())
  );

CREATE POLICY "Students insert own prep brief"
  ON public.booking_prep_briefs FOR INSERT
  TO authenticated
  WITH CHECK (
    student_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_prep_briefs.booking_id
        AND b.student_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "Students and admins update prep briefs"
  ON public.booking_prep_briefs FOR UPDATE
  TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR (SELECT public.is_admin_user())
  )
  WITH CHECK (
    student_id = (SELECT auth.uid())
    OR (SELECT public.is_admin_user())
  );

-- 4. Mentor Quality & 8-Criteria Fairness Snapshots table
CREATE TABLE IF NOT EXISTS public.mentor_quality_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.mentor_profiles(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  completed_sessions INTEGER NOT NULL DEFAULT 0,
  report_completion_rate NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
  sla_compliance_rate NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
  feedback_quality_score NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
  student_satisfaction_score NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
  evidence_score NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
  valid_complaints_count INTEGER NOT NULL DEFAULT 0,
  repeat_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  evaluation_consistency_score NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
  overall_fairness_score NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
  criteria_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT unique_mentor_snapshot_window UNIQUE (mentor_id, period_start, period_end)
);

ALTER TABLE public.mentor_quality_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mentor_quality_snapshots FROM anon;
GRANT SELECT ON public.mentor_quality_snapshots TO authenticated;

CREATE POLICY "Mentors and admins view quality snapshots"
  ON public.mentor_quality_snapshots FOR SELECT
  TO authenticated
  USING (
    mentor_id = (SELECT auth.uid())
    OR (SELECT public.is_admin_user())
  );

-- 5. Update submit_session_feedback (backward-compatible + blind isolation + behaviour/clarity ratings)
DROP FUNCTION IF EXISTS public.submit_session_feedback(UUID, UUID, NUMERIC, TEXT, BOOLEAN);

CREATE OR REPLACE FUNCTION public.submit_session_feedback(
  p_booking_id UUID,
  p_student_id UUID,
  p_rating NUMERIC,
  p_feedback_text TEXT DEFAULT NULL,
  p_recommend_to_peers BOOLEAN DEFAULT true,
  p_behaviour_rating NUMERIC DEFAULT NULL,
  p_clarity_rating NUMERIC DEFAULT NULL,
  p_disagreement_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_booking RECORD;
  v_feedback_id UUID;
  v_avg_rating NUMERIC(3, 2);
  v_count INTEGER;
  v_report_submitted BOOLEAN := FALSE;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_student_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch.';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id AND student_id = p_student_id;

  IF v_booking IS NULL THEN
    RAISE EXCEPTION 'Booking not found or student unauthorized.';
  END IF;

  IF v_booking.status != 'completed' THEN
    RAISE EXCEPTION 'Feedback can only be submitted after session completion.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.session_reports
    WHERE booking_id = p_booking_id AND report_status = 'submitted'
  ) INTO v_report_submitted;

  PERFORM set_config('app.trusted_rpc', 'true', true);

  INSERT INTO public.session_feedback (
    booking_id,
    student_id,
    mentor_id,
    rating,
    feedback_text,
    recommend_to_peers,
    is_self_reported,
    is_blind_released,
    behaviour_rating,
    clarity_rating,
    disagreement_note
  ) VALUES (
    p_booking_id,
    p_student_id,
    v_booking.mentor_id,
    p_rating,
    p_feedback_text,
    COALESCE(p_recommend_to_peers, true),
    TRUE,
    v_report_submitted,
    p_behaviour_rating,
    p_clarity_rating,
    NULLIF(trim(COALESCE(p_disagreement_note, '')), '')
  )
  ON CONFLICT (booking_id) DO UPDATE SET
    rating = EXCLUDED.rating,
    feedback_text = EXCLUDED.feedback_text,
    recommend_to_peers = EXCLUDED.recommend_to_peers,
    behaviour_rating = COALESCE(EXCLUDED.behaviour_rating, public.session_feedback.behaviour_rating),
    clarity_rating = COALESCE(EXCLUDED.clarity_rating, public.session_feedback.clarity_rating),
    disagreement_note = COALESCE(EXCLUDED.disagreement_note, public.session_feedback.disagreement_note),
    is_blind_released = v_report_submitted
  RETURNING id INTO v_feedback_id;

  -- Recompute mentor public rating immediately (visible from 1st rating)
  SELECT AVG(rating), COUNT(*) INTO v_avg_rating, v_count
  FROM public.session_feedback
  WHERE mentor_id = v_booking.mentor_id;

  UPDATE public.mentor_profiles
  SET rating = ROUND(COALESCE(v_avg_rating, 0), 2),
      reviews_count = COALESCE(v_count, 0),
      updated_at = timezone('utc'::text, now())
  WHERE id = v_booking.mentor_id;

  -- Only notify mentor immediately once report is already submitted (blind hold protection)
  IF v_report_submitted THEN
    PERFORM public.create_system_notification(
      v_booking.mentor_id,
      'New Session Review Received (' || v_booking.booking_ref || ')',
      'A student rated your ' || v_booking.service_code::text || ' session ' || p_rating::text || '/5.',
      'feedback',
      'feedback_submitted_' || v_feedback_id::text
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'feedback_id', v_feedback_id,
    'is_blind_released', v_report_submitted,
    'mentor_rating_updated', ROUND(COALESCE(v_avg_rating, 0), 2),
    'reviews_count', v_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_session_feedback(UUID, UUID, NUMERIC, TEXT, BOOLEAN, NUMERIC, NUMERIC, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_session_feedback(UUID, UUID, NUMERIC, TEXT, BOOLEAN, NUMERIC, NUMERIC, TEXT) TO authenticated, service_role;

-- 6. Update submit_structured_session_report to store Verdict, Top-3 Evidence Weaknesses, AI Audit & Release Blind Feedback
DROP FUNCTION IF EXISTS public.submit_structured_session_report(UUID, UUID, JSONB, TEXT, TEXT[], TEXT[], JSONB, TEXT, TEXT, TEXT, JSONB);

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
  p_structured_sections JSONB DEFAULT '{}'::jsonb,
  p_verdict TEXT DEFAULT NULL,
  p_verdict_rationale TEXT DEFAULT NULL,
  p_strengths_json JSONB DEFAULT '[]'::jsonb,
  p_weaknesses_json JSONB DEFAULT '[]'::jsonb,
  p_ai_check_used BOOLEAN DEFAULT false,
  p_ai_quality_audit JSONB DEFAULT NULL,
  p_ai_overrides_json JSONB DEFAULT '[]'::jsonb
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
  v_timeframe TEXT;
  v_proposed_count INTEGER := 0;
  v_clean_verdict TEXT;
  v_capped_weaknesses JSONB := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_mentor_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch submitting report.';
  END IF;

  v_clean_verdict := NULLIF(trim(COALESCE(p_verdict, '')), '');
  IF v_clean_verdict IS NOT NULL AND v_clean_verdict NOT IN ('strong_hire', 'lean_hire', 'not_ready') THEN
    RAISE EXCEPTION 'Invalid verdict. Must be strong_hire, lean_hire, or not_ready.';
  END IF;

  IF p_weaknesses_json IS NOT NULL AND jsonb_typeof(p_weaknesses_json) = 'array' THEN
    SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb)
    INTO v_capped_weaknesses
    FROM (
      SELECT elem
      FROM jsonb_array_elements(p_weaknesses_json) WITH ORDINALITY AS t(elem, ord)
      WHERE ord <= 3
    ) sub;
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
      verdict = COALESCE(v_clean_verdict, verdict),
      verdict_rationale = COALESCE(NULLIF(trim(COALESCE(p_verdict_rationale, '')), ''), verdict_rationale),
      strengths_json = COALESCE(p_strengths_json, '[]'::jsonb),
      weaknesses_json = v_capped_weaknesses,
      ai_check_used = COALESCE(p_ai_check_used, false),
      ai_quality_audit = COALESCE(p_ai_quality_audit, ai_quality_audit),
      ai_overrides_json = COALESCE(p_ai_overrides_json, '[]'::jsonb),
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
      report_status, template_key, structured_sections,
      verdict, verdict_rationale, strengths_json, weaknesses_json,
      ai_check_used, ai_quality_audit, ai_overrides_json
    ) VALUES (
      p_booking_id, p_mentor_id, v_booking.student_id, v_booking.service_code, v_new_version, TRUE,
      p_rubric_scores, p_summary_notes, p_strengths, p_growth_areas, COALESCE(p_action_items, '[]'::jsonb),
      p_deliverable_pdf_url, v_sha256, v_sla_deadline, timezone('utc'::text, now()), v_is_late,
      'submitted', p_template_key, COALESCE(p_structured_sections, '{}'::jsonb),
      v_clean_verdict, NULLIF(trim(COALESCE(p_verdict_rationale, '')), ''),
      COALESCE(p_strengths_json, '[]'::jsonb), v_capped_weaknesses,
      COALESCE(p_ai_check_used, false), p_ai_quality_audit, COALESCE(p_ai_overrides_json, '[]'::jsonb)
    ) RETURNING id INTO v_new_report_id;
  END IF;

  -- Complete booking cleanly if not already completed
  UPDATE public.bookings
  SET status = 'completed', updated_at = timezone('utc'::text, now())
  WHERE id = p_booking_id AND status != 'completed';

  -- Release blind feedback now that mentor verdict & report are finalized
  UPDATE public.session_feedback
  SET is_blind_released = TRUE
  WHERE booking_id = p_booking_id AND is_blind_released = FALSE;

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
        NULLIF(trim(v_item->>'action'), ''),
        NULLIF(trim(v_item->>'title'), ''),
        NULLIF(trim(v_item #>> '{}'), '')
      );
      v_timeframe := COALESCE(
        NULLIF(trim(v_item->>'due_in'), ''),
        NULLIF(trim(v_item->>'timeframe'), '')
      );
      IF v_task_title IS NOT NULL AND v_task_title != '' AND left(v_task_title, 1) != '{' THEN
        INSERT INTO public.career_journey_tasks (
          user_id, title, description, category, source_type,
          source_booking_id, source_report_id, service_code, status, priority, metadata
        ) VALUES (
          v_booking.student_id,
          v_task_title,
          COALESCE(NULLIF(trim(v_item->>'owner'), ''), 'Mentor recommendation')
            || CASE WHEN v_timeframe IS NOT NULL THEN ' • Target: ' || v_timeframe ELSE '' END,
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

  -- Safely update achievements & referral lifecycle when available
  BEGIN
    PERFORM public.sync_booking_referral_lifecycle(p_booking_id);
  EXCEPTION WHEN undefined_function THEN
    NULL;
  END;

  BEGIN
    PERFORM public.evaluate_user_achievements(p_mentor_id);
    PERFORM public.evaluate_user_achievements(v_booking.student_id);
  EXCEPTION WHEN undefined_function THEN
    NULL;
  END;

  PERFORM public.create_system_notification(
    v_booking.student_id,
    'Deliverable Report Ready (' || v_booking.booking_ref || ')',
    'Your mentor submitted your verdict & structured report with ' || v_proposed_count::text || ' Career Journey actions.',
    'report',
    'report_submitted_' || v_new_report_id::text
  );

  RETURN jsonb_build_object(
    'success', true,
    'report_id', v_new_report_id,
    'booking_id', p_booking_id,
    'version', v_new_version,
    'verdict', v_clean_verdict,
    'is_late', v_is_late,
    'sha256', v_sha256,
    'escrow_unlocked', NOT v_is_late,
    'proposed_tasks_count', v_proposed_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_structured_session_report(UUID, UUID, JSONB, TEXT, TEXT[], TEXT[], JSONB, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, JSONB, JSONB, BOOLEAN, JSONB, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_structured_session_report(UUID, UUID, JSONB, TEXT, TEXT[], TEXT[], JSONB, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, JSONB, JSONB, BOOLEAN, JSONB, JSONB) TO authenticated, service_role;

-- 7. 8-Criteria Mentor Quality & Fairness Scorecard RPC
CREATE OR REPLACE FUNCTION public.compute_mentor_fairness_snapshot(p_mentor_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_cur_start TIMESTAMPTZ := v_now - INTERVAL '30 days';
  v_prev_start TIMESTAMPTZ := v_now - INTERVAL '60 days';

  v_completed_all INTEGER := 0;
  v_submitted_reports INTEGER := 0;
  v_on_time_reports INTEGER := 0;
  v_evidence_reports INTEGER := 0;
  v_distinct_students INTEGER := 0;
  v_repeat_students INTEGER := 0;
  v_valid_complaints INTEGER := 0;
  v_feedback_count INTEGER := 0;
  v_avg_satisfaction NUMERIC(5, 2) := 100.0;
  v_avg_rubric_std NUMERIC(5, 2) := 0.0;
  v_reports_with_notes INTEGER := 0;

  v_report_completion NUMERIC(5, 2) := 100.0;
  v_sla_rate NUMERIC(5, 2) := 100.0;
  v_feedback_quality NUMERIC(5, 2) := 100.0;
  v_evidence_score NUMERIC(5, 2) := 100.0;
  v_repeat_rate NUMERIC(5, 2) := 0.0;
  v_eval_consistency NUMERIC(5, 2) := 90.0;
  v_complaint_penalty NUMERIC(5, 2) := 0.0;
  v_overall_fairness NUMERIC(5, 2) := 100.0;

  v_prev_sla NUMERIC(5, 2) := NULL;
  v_prev_completion NUMERIC(5, 2) := NULL;
  v_prev_completed INTEGER := 0;
  v_prev_submitted INTEGER := 0;
  v_prev_ontime INTEGER := 0;
  v_delta_overall NUMERIC(5, 2) := 0.0;
BEGIN
  SELECT COUNT(*)::INTEGER INTO v_completed_all
  FROM public.bookings
  WHERE mentor_id = p_mentor_id AND status = 'completed';

  SELECT
    COUNT(*)::INTEGER,
    COUNT(*) FILTER (WHERE is_late = FALSE)::INTEGER,
    COUNT(*) FILTER (
      WHERE (jsonb_typeof(weaknesses_json) = 'array' AND jsonb_array_length(weaknesses_json) > 0)
         OR array_length(growth_areas, 1) > 0
    )::INTEGER,
    COUNT(*) FILTER (WHERE char_length(COALESCE(summary_notes, '')) >= 80)::INTEGER
  INTO v_submitted_reports, v_on_time_reports, v_evidence_reports, v_reports_with_notes
  FROM public.session_reports
  WHERE mentor_id = p_mentor_id AND is_latest = TRUE AND report_status = 'submitted';

  IF v_completed_all > 0 THEN
    v_report_completion := LEAST(100.0, ROUND((v_submitted_reports::NUMERIC / v_completed_all::NUMERIC) * 100.0, 2));
  END IF;

  IF v_submitted_reports > 0 THEN
    v_sla_rate := ROUND((v_on_time_reports::NUMERIC / v_submitted_reports::NUMERIC) * 100.0, 2);
    v_evidence_score := ROUND((v_evidence_reports::NUMERIC / v_submitted_reports::NUMERIC) * 100.0, 2);
    v_feedback_quality := ROUND((v_reports_with_notes::NUMERIC / v_submitted_reports::NUMERIC) * 100.0, 2);
  END IF;

  -- Student satisfaction strictly measured from student ratings (never penalized by mentor's not_ready verdict)
  SELECT
    COUNT(*)::INTEGER,
    ROUND(COALESCE(AVG(COALESCE((COALESCE(behaviour_rating, rating) + COALESCE(clarity_rating, rating)) / 2.0, rating)) * 20.0, 100.0), 2)
  INTO v_feedback_count, v_avg_satisfaction
  FROM public.session_feedback
  WHERE mentor_id = p_mentor_id;

  -- Validated complaints against mentor from disputes
  SELECT COUNT(*)::INTEGER INTO v_valid_complaints
  FROM public.disputes d
  JOIN public.bookings b ON b.id = d.booking_id
  WHERE b.mentor_id = p_mentor_id
    AND d.status = 'resolved_refund';

  -- Student repeat rate
  SELECT
    COUNT(DISTINCT student_id)::INTEGER,
    COUNT(DISTINCT student_id) FILTER (WHERE cnt >= 2)::INTEGER
  INTO v_distinct_students, v_repeat_students
  FROM (
    SELECT student_id, COUNT(*) AS cnt
    FROM public.bookings
    WHERE mentor_id = p_mentor_id AND status = 'completed'
    GROUP BY student_id
  ) st;

  IF v_distinct_students > 0 THEN
    v_repeat_rate := ROUND((v_repeat_students::NUMERIC / v_distinct_students::NUMERIC) * 100.0, 2);
  END IF;

  -- Evaluation consistency across delivered rubric averages
  SELECT COALESCE(STDDEV_POP(avg_dim), 0.0)
  INTO v_avg_rubric_std
  FROM (
    SELECT (
      SELECT AVG((val)::NUMERIC)
      FROM jsonb_each_text(sr.rubric_scores) AS kv(k, val)
      WHERE val ~ '^[0-9]+(\.[0-9]+)?$'
    ) AS avg_dim
    FROM public.session_reports sr
    WHERE sr.mentor_id = p_mentor_id AND sr.is_latest = TRUE AND sr.report_status = 'submitted'
  ) dims
  WHERE avg_dim IS NOT NULL;

  IF v_submitted_reports >= 2 THEN
    v_eval_consistency := GREATEST(60.0, LEAST(100.0, ROUND(100.0 - (v_avg_rubric_std * 10.0), 2)));
  ELSE
    v_eval_consistency := 95.0;
  END IF;

  v_complaint_penalty := LEAST(40.0, v_valid_complaints * 10.0);

  v_overall_fairness := GREATEST(0.0, LEAST(100.0, ROUND(
    (v_report_completion * 0.20)
    + (v_sla_rate * 0.20)
    + (v_feedback_quality * 0.15)
    + (v_avg_satisfaction * 0.15)
    + (v_evidence_score * 0.15)
    + (v_eval_consistency * 0.10)
    + (LEAST(100.0, v_repeat_rate * 2.5) * 0.05)
    - v_complaint_penalty
  , 2)));

  -- Previous 30-day window comparison (31-60 days ago vs last 30 days)
  SELECT COUNT(*)::INTEGER INTO v_prev_completed
  FROM public.bookings
  WHERE mentor_id = p_mentor_id AND status = 'completed'
    AND updated_at >= v_prev_start AND updated_at < v_cur_start;

  SELECT
    COUNT(*)::INTEGER,
    COUNT(*) FILTER (WHERE is_late = FALSE)::INTEGER
  INTO v_prev_submitted, v_prev_ontime
  FROM public.session_reports
  WHERE mentor_id = p_mentor_id AND is_latest = TRUE AND report_status = 'submitted'
    AND submitted_at >= v_prev_start AND submitted_at < v_cur_start;

  IF v_prev_completed > 0 THEN
    v_prev_completion := ROUND((v_prev_submitted::NUMERIC / v_prev_completed::NUMERIC) * 100.0, 2);
  END IF;
  IF v_prev_submitted > 0 THEN
    v_prev_sla := ROUND((v_prev_ontime::NUMERIC / v_prev_submitted::NUMERIC) * 100.0, 2);
  END IF;

  IF v_prev_sla IS NOT NULL THEN
    v_delta_overall := ROUND(v_sla_rate - v_prev_sla, 2);
  END IF;

  INSERT INTO public.mentor_quality_snapshots (
    mentor_id, period_start, period_end, completed_sessions,
    report_completion_rate, sla_compliance_rate, feedback_quality_score,
    student_satisfaction_score, evidence_score, valid_complaints_count,
    repeat_rate, evaluation_consistency_score, overall_fairness_score, criteria_json
  ) VALUES (
    p_mentor_id, (v_cur_start::DATE), (v_now::DATE), v_completed_all,
    v_report_completion, v_sla_rate, v_feedback_quality,
    v_avg_satisfaction, v_evidence_score, v_valid_complaints,
    v_repeat_rate, v_eval_consistency, v_overall_fairness,
    jsonb_build_object(
      'feedback_count', v_feedback_count,
      'prev_sla_rate', v_prev_sla,
      'prev_completion_rate', v_prev_completion,
      'sla_delta', v_delta_overall
    )
  )
  ON CONFLICT (mentor_id, period_start, period_end) DO UPDATE SET
    completed_sessions = EXCLUDED.completed_sessions,
    report_completion_rate = EXCLUDED.report_completion_rate,
    sla_compliance_rate = EXCLUDED.sla_compliance_rate,
    feedback_quality_score = EXCLUDED.feedback_quality_score,
    student_satisfaction_score = EXCLUDED.student_satisfaction_score,
    evidence_score = EXCLUDED.evidence_score,
    valid_complaints_count = EXCLUDED.valid_complaints_count,
    repeat_rate = EXCLUDED.repeat_rate,
    evaluation_consistency_score = EXCLUDED.evaluation_consistency_score,
    overall_fairness_score = EXCLUDED.overall_fairness_score,
    criteria_json = EXCLUDED.criteria_json;

  RETURN jsonb_build_object(
    'mentor_id', p_mentor_id,
    'overall_fairness_score', v_overall_fairness,
    'completed_sessions', v_completed_all,
    'criteria', jsonb_build_object(
      'report_completion_rate', v_report_completion,
      'sla_compliance_rate', v_sla_rate,
      'feedback_quality_score', v_feedback_quality,
      'student_satisfaction_score', v_avg_satisfaction,
      'evidence_score', v_evidence_score,
      'valid_complaints_count', v_valid_complaints,
      'repeat_rate', v_repeat_rate,
      'evaluation_consistency_score', v_eval_consistency
    ),
    'comparison', jsonb_build_object(
      'prev_sla_rate', v_prev_sla,
      'prev_completion_rate', v_prev_completion,
      'sla_delta', v_delta_overall,
      'feedback_count', v_feedback_count
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.compute_mentor_fairness_snapshot(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.compute_mentor_fairness_snapshot(UUID) TO authenticated, service_role;
