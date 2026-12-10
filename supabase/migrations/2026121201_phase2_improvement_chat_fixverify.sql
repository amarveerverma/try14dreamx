-- Phase 2: AI Improvement Plan Extensions, Booking Chat Threads (8A),
-- and 7-Day Fix Verification (V01 at ₹149 with 80/20 Settlement & 24h Mentor Priority)

-- 1. Insert canonical V01 service row (₹149 = 14900 paise)
INSERT INTO public.services (
  id, code, slug, title, short_description, full_description,
  category, duration_minutes, list_paise, deliverable, sla_hours,
  format, popular, prerequisites, rubric_criteria, is_mvp_active,
  is_selectable_for_mentors, mvp_display_title
) VALUES (
  'v01',
  'V01',
  'v01-fix-verification',
  '7-Day Fix Verification',
  'Fast 24h verification of fixes made against your prior report weaknesses.',
  'Submit your revised resume, portfolio, or prep artifact within 7 days of receiving your structured report for a focused Fixed / Needs More Work verification.',
  'Resume & Profile',
  15,
  14900,
  'Per-weakness Fixed / Needs More Work checklist + comparison commentary.',
  24,
  'Async Video & PDF',
  false,
  ARRAY['Completed report within 7 days'],
  ARRAY['Weakness Resolution', 'Evidence Clarity'],
  true,
  true,
  '7-Day Fix Verification'
) ON CONFLICT (id) DO UPDATE SET
  list_paise = EXCLUDED.list_paise,
  sla_hours = EXCLUDED.sla_hours,
  is_mvp_active = true,
  is_selectable_for_mentors = true;

-- 2. Extend career_journey_tasks with structured AI micro-steps, resources & practice prompts
ALTER TABLE public.career_journey_tasks
  ADD COLUMN IF NOT EXISTS micro_steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS resources_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS practice_prompts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS evidence_submission_note TEXT;

-- 3. Booking Chat Threads (Scoping strictly to booking student, assigned mentor & admins)
CREATE TABLE IF NOT EXISTS public.booking_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('student', 'mentor', 'admin')),
  body TEXT NOT NULL,
  ai_assisted BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_booking_messages_booking ON public.booking_messages(booking_id, created_at ASC);

ALTER TABLE public.booking_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.booking_messages FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.booking_messages TO authenticated;

CREATE POLICY "Participants view booking messages"
  ON public.booking_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_messages.booking_id
        AND (b.student_id = (SELECT auth.uid()) OR b.mentor_id = (SELECT auth.uid()))
    )
    OR (SELECT public.is_admin_user())
  );

CREATE POLICY "Participants insert booking messages"
  ON public.booking_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND (
      EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.id = booking_messages.booking_id
          AND (b.student_id = (SELECT auth.uid()) OR b.mentor_id = (SELECT auth.uid()))
      )
      OR (SELECT public.is_admin_user())
    )
  );

CREATE POLICY "Participants mark messages read"
  ON public.booking_messages FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_messages.booking_id
        AND (b.student_id = (SELECT auth.uid()) OR b.mentor_id = (SELECT auth.uid()))
    )
    OR (SELECT public.is_admin_user())
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_messages.booking_id
        AND (b.student_id = (SELECT auth.uid()) OR b.mentor_id = (SELECT auth.uid()))
    )
    OR (SELECT public.is_admin_user())
  );

-- 4. 7-Day Fix Verification Requests (#4)
CREATE TABLE IF NOT EXISTS public.fix_verification_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  original_report_id UUID NOT NULL REFERENCES public.session_reports(id) ON DELETE CASCADE,
  original_booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  follow_up_booking_id UUID UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  original_mentor_id UUID NOT NULL REFERENCES public.mentor_profiles(id) ON DELETE CASCADE,
  assigned_mentor_id UUID REFERENCES public.mentor_profiles(id) ON DELETE SET NULL,
  eligible_until TIMESTAMPTZ NOT NULL,
  priority_expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'awaiting_original_mentor' CHECK (
    status IN ('awaiting_original_mentor', 'open_fallback_pool', 'claimed', 'submitted', 'refunded', 'cancelled')
  ),
  revised_artifact_url TEXT,
  revision_notes TEXT,
  weakness_checks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  final_recommendation TEXT,
  fallback_choice TEXT CHECK (fallback_choice IS NULL OR fallback_choice IN ('wait', 'reassign', 'refund')),
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_fix_verify_student ON public.fix_verification_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_fix_verify_mentor ON public.fix_verification_requests(original_mentor_id, assigned_mentor_id, status);

ALTER TABLE public.fix_verification_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fix_verification_requests FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.fix_verification_requests TO authenticated;

CREATE POLICY "Participants view fix verification requests"
  ON public.fix_verification_requests FOR SELECT
  TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR original_mentor_id = (SELECT auth.uid())
    OR assigned_mentor_id = (SELECT auth.uid())
    OR (
      status = 'open_fallback_pool'
      AND EXISTS (
        SELECT 1 FROM public.mentor_profiles mp
        WHERE mp.id = (SELECT auth.uid())
          AND mp.verification_status = 'approved'
          AND mp.account_status = 'active'
      )
    )
    OR (SELECT public.is_admin_user())
  );

CREATE POLICY "Students create own fix verification requests"
  ON public.fix_verification_requests FOR INSERT
  TO authenticated
  WITH CHECK (student_id = (SELECT auth.uid()));

CREATE POLICY "Participants update fix verification requests"
  ON public.fix_verification_requests FOR UPDATE
  TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR original_mentor_id = (SELECT auth.uid())
    OR assigned_mentor_id = (SELECT auth.uid())
    OR (
      status = 'open_fallback_pool'
      AND EXISTS (
        SELECT 1 FROM public.mentor_profiles mp
        WHERE mp.id = (SELECT auth.uid())
          AND mp.verification_status = 'approved'
          AND mp.account_status = 'active'
      )
    )
    OR (SELECT public.is_admin_user())
  )
  WITH CHECK (true);

-- 5. RPC to create V01 follow-up booking & 80/20 settlement inside 7-day window
CREATE OR REPLACE FUNCTION public.create_fix_verification_booking(
  p_student_id UUID,
  p_original_report_id UUID,
  p_revised_artifact_url TEXT DEFAULT NULL,
  p_revision_notes TEXT DEFAULT NULL,
  p_payment_reference TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_report public.session_reports%ROWTYPE;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_eligible_until TIMESTAMPTZ;
  v_priority_until TIMESTAMPTZ;
  v_existing public.fix_verification_requests%ROWTYPE;
  v_booking_id UUID;
  v_booking_ref TEXT;
  v_fix_req_id UUID;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_student_id THEN
    RAISE EXCEPTION 'Unauthorized user mismatch.';
  END IF;

  SELECT * INTO v_report
  FROM public.session_reports
  WHERE id = p_original_report_id AND student_id = p_student_id AND report_status = 'submitted'
  LIMIT 1;

  IF v_report.id IS NULL THEN
    RAISE EXCEPTION 'Delivered report not found for this student.';
  END IF;

  v_eligible_until := COALESCE(v_report.submitted_at, v_report.created_at) + INTERVAL '7 days';
  IF v_now > v_eligible_until THEN
    RAISE EXCEPTION '7-day Fix Verification window has expired for this report.';
  END IF;

  SELECT * INTO v_existing
  FROM public.fix_verification_requests
  WHERE original_report_id = p_original_report_id
    AND status NOT IN ('refunded', 'cancelled')
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'already_exists', true,
      'fix_request_id', v_existing.id,
      'follow_up_booking_id', v_existing.follow_up_booking_id
    );
  END IF;

  v_booking_ref := 'DX-FIX-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));
  v_priority_until := v_now + INTERVAL '24 hours';

  INSERT INTO public.bookings (
    booking_ref, student_id, mentor_id, service_code,
    session_start, session_end, duration_minutes, amount_paise,
    status, payment_status, payment_reference, pre_session_notes, candidate_resume_url
  ) VALUES (
    v_booking_ref, p_student_id, v_report.mentor_id, 'V01',
    v_now, v_now + INTERVAL '24 hours', 15, 14900,
    'confirmed', 'captured', COALESCE(p_payment_reference, 'fix_' || v_booking_ref),
    COALESCE(NULLIF(trim(COALESCE(p_revision_notes, '')), ''), '7-Day Fix Verification against report'),
    NULLIF(trim(COALESCE(p_revised_artifact_url, '')), '')
  ) RETURNING id INTO v_booking_id;

  -- Preserve 80% / 20% non-dilution split on ₹149 (14900 paise -> 11920 mentor / 2980 platform)
  INSERT INTO public.mentor_settlements (
    booking_id, mentor_id, gross_amount_paise, platform_fee_paise,
    mentor_net_paise, payout_status
  ) VALUES (
    v_booking_id, v_report.mentor_id, 14900, 2980, 11920, 'in_escrow'
  );

  INSERT INTO public.fix_verification_requests (
    original_report_id, original_booking_id, follow_up_booking_id,
    student_id, original_mentor_id, assigned_mentor_id,
    eligible_until, priority_expires_at, status,
    revised_artifact_url, revision_notes
  ) VALUES (
    p_original_report_id, v_report.booking_id, v_booking_id,
    p_student_id, v_report.mentor_id, v_report.mentor_id,
    v_eligible_until, v_priority_until, 'awaiting_original_mentor',
    NULLIF(trim(COALESCE(p_revised_artifact_url, '')), ''),
    NULLIF(trim(COALESCE(p_revision_notes, '')), '')
  ) RETURNING id INTO v_fix_req_id;

  PERFORM public.create_system_notification(
    v_report.mentor_id,
    'New 7-Day Fix Verification Request (' || v_booking_ref || ')',
    'Your previous student submitted updated fixes for ₹149 verification (24h priority window).',
    'booking',
    'fix_verify_' || v_fix_req_id::text
  );

  RETURN jsonb_build_object(
    'success', true,
    'fix_request_id', v_fix_req_id,
    'follow_up_booking_id', v_booking_id,
    'booking_ref', v_booking_ref,
    'priority_expires_at', v_priority_until,
    'eligible_until', v_eligible_until
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_fix_verification_booking(UUID, UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_fix_verification_booking(UUID, UUID, TEXT, TEXT, TEXT) TO authenticated, service_role;
