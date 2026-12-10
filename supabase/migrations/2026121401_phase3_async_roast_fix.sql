-- Phase 3: Async Service Line (A01-A04 Roast & Fix, ₹199-₹299)
-- Slot-free asynchronous checkout, Mentor Async Queue, 80/20 Settlement & Optional External Video Adapter

INSERT INTO public.services (
  id, code, slug, title, short_description, full_description,
  category, duration_minutes, list_paise, deliverable, sla_hours,
  format, popular, prerequisites, rubric_criteria, is_mvp_active,
  is_selectable_for_mentors, mvp_display_title
) VALUES
  (
    'a01', 'A01', 'a01-resume-roast-fix', 'Async Resume Roast & Fix',
    'No scheduling needed — sharp line-by-line resume teardown + top-3 fixes within 48h.',
    'Upload your resume and optional <=5m Loom/Drive/Unlisted YouTube walkthrough link. Receive a clinical async teardown and optional video critique.',
    'Resume & Profile', 0, 19900,
    'Structured written teardown + Top-3 fixes + optional <=5m video critique.', 48,
    'Async Video & PDF', true, ARRAY['Resume PDF uploaded'],
    ARRAY['Impact Quantification', 'Clarity & Hierarchy', 'ATS Hygiene'],
    true, true, 'Resume Roast & Fix'
  ),
  (
    'a02', 'A02', 'a02-linkedin-roast-fix', 'Async LinkedIn Roast & Fix',
    'Async teardown of your LinkedIn headline, about, and recruiter discoverability.',
    'Submit your LinkedIn URL or PDF plus optional <=5m video context. Get copy-ready rewrites and search optimization within 48h.',
    'Resume & Profile', 0, 19900,
    'Headline & About rewrites + Searchability Checklist + optional <=5m video.', 48,
    'Async Video & PDF', false, ARRAY['LinkedIn URL or PDF'],
    ARRAY['Recruiter SEO', 'Positioning Narrative', 'Proof Signals'],
    true, true, 'LinkedIn Roast & Fix'
  ),
  (
    'a03', 'A03', 'a03-portfolio-roast-fix', 'Async Portfolio & GitHub Roast',
    'Asynchronous audit of your flagship GitHub repos, READMEs, and case studies.',
    'Submit up to 2 repo/portfolio links and optional <=5m walkthrough video for a practical engineering teardown within 48h.',
    'Resume & Profile', 0, 24900,
    'Architecture & README teardown + Top-3 project fixes + optional <=5m video.', 48,
    'Async Video & PDF', false, ARRAY['GitHub or Portfolio URL'],
    ARRAY['Code Presentation', 'Architecture Depth', 'Outcome Framing'],
    true, true, 'Portfolio Roast & Fix'
  ),
  (
    'a04', 'A04', 'a04-complete-profile-roast', 'Complete Career Profile Roast & Fix',
    'All-in-one asynchronous roast covering Resume, LinkedIn, and Portfolio together.',
    'Submit your resume, LinkedIn, and portfolio links together for a unified cross-channel branding and signal consistency teardown within 48h.',
    'Resume & Profile', 0, 29900,
    'Unified multi-asset teardown + priority 7-day fix roadmap + optional video.', 48,
    'Async Video & PDF', false, ARRAY['Resume + LinkedIn/Portfolio'],
    ARRAY['Cross-Channel Consistency', 'Role Alignment', 'High-Impact Fixes'],
    true, true, 'Full Profile Roast & Fix'
  )
ON CONFLICT (id) DO UPDATE SET
  list_paise = EXCLUDED.list_paise,
  duration_minutes = 0,
  is_mvp_active = true,
  is_selectable_for_mentors = true;

CREATE TABLE IF NOT EXISTS public.async_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mentor_id UUID REFERENCES public.mentor_profiles(id) ON DELETE SET NULL,
  service_code public.service_code NOT NULL,
  artifact_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  student_note TEXT,
  student_video_link TEXT,
  mentor_teardown_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  mentor_video_link TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'claimed', 'submitted', 'cancelled')),
  sla_deadline_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_async_reviews_status ON public.async_reviews(status, mentor_id);
CREATE INDEX IF NOT EXISTS idx_async_reviews_student ON public.async_reviews(student_id);

ALTER TABLE public.async_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.async_reviews FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.async_reviews TO authenticated;

CREATE POLICY "Participants and verified mentors view async reviews"
  ON public.async_reviews FOR SELECT
  TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR mentor_id = (SELECT auth.uid())
    OR (
      status = 'queued'
      AND EXISTS (
        SELECT 1 FROM public.mentor_profiles mp
        WHERE mp.id = (SELECT auth.uid())
          AND mp.verification_status = 'approved'
          AND mp.account_status = 'active'
      )
    )
    OR (SELECT public.is_admin_user())
  );

CREATE POLICY "Students create own async reviews"
  ON public.async_reviews FOR INSERT
  TO authenticated
  WITH CHECK (student_id = (SELECT auth.uid()));

CREATE POLICY "Participants and active mentors update async reviews"
  ON public.async_reviews FOR UPDATE
  TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR mentor_id = (SELECT auth.uid())
    OR (
      status = 'queued'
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

CREATE OR REPLACE FUNCTION public.create_async_roast_booking(
  p_student_id UUID,
  p_service_code public.service_code,
  p_mentor_id UUID DEFAULT NULL,
  p_artifact_urls JSONB DEFAULT '[]'::jsonb,
  p_student_note TEXT DEFAULT NULL,
  p_student_video_link TEXT DEFAULT NULL,
  p_payment_reference TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_svc public.services%ROWTYPE;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_sla TIMESTAMPTZ := v_now + INTERVAL '48 hours';
  v_booking_id UUID;
  v_booking_ref TEXT;
  v_async_id UUID;
  v_mentor_id UUID := p_mentor_id;
  v_fallback_mentor_id UUID;
  v_mentor_net BIGINT;
  v_platform_fee BIGINT;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_student_id THEN
    RAISE EXCEPTION 'Unauthorized user mismatch.';
  END IF;

  IF p_service_code::text NOT IN ('A01', 'A02', 'A03', 'A04') THEN
    RAISE EXCEPTION 'Service code % is not an Async Roast & Fix SKU.', p_service_code;
  END IF;

  SELECT * INTO v_svc FROM public.services WHERE code = p_service_code;
  IF v_svc.id IS NULL THEN
    RAISE EXCEPTION 'Service not found.';
  END IF;

  IF v_mentor_id IS NULL THEN
    SELECT id INTO v_fallback_mentor_id
    FROM public.mentor_profiles
    WHERE verification_status = 'approved' AND account_status = 'active'
    ORDER BY completed_sessions_count DESC
    LIMIT 1;
    v_mentor_id := COALESCE(v_fallback_mentor_id, p_student_id);
  END IF;

  v_booking_ref := 'DX-RST-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));
  v_mentor_net := ROUND(v_svc.list_paise * 0.80);
  v_platform_fee := v_svc.list_paise - v_mentor_net;

  INSERT INTO public.bookings (
    booking_ref, student_id, mentor_id, service_code,
    session_start, session_end, duration_minutes, amount_paise,
    status, payment_status, payment_reference, pre_session_notes
  ) VALUES (
    v_booking_ref, p_student_id, v_mentor_id, p_service_code,
    v_now, v_sla, 0, v_svc.list_paise,
    'confirmed', 'captured', COALESCE(p_payment_reference, 'roast_' || v_booking_ref),
    COALESCE(NULLIF(trim(COALESCE(p_student_note, '')), ''), 'Async Roast & Fix submission')
  ) RETURNING id INTO v_booking_id;

  INSERT INTO public.mentor_settlements (
    booking_id, mentor_id, gross_amount_paise, platform_fee_paise,
    mentor_net_paise, payout_status
  ) VALUES (
    v_booking_id, v_mentor_id, v_svc.list_paise, v_platform_fee, v_mentor_net, 'in_escrow'
  );

  INSERT INTO public.async_reviews (
    booking_id, student_id, mentor_id, service_code,
    artifact_urls, student_note, student_video_link,
    status, sla_deadline_at
  ) VALUES (
    v_booking_id, p_student_id, p_mentor_id, p_service_code,
    COALESCE(p_artifact_urls, '[]'::jsonb),
    NULLIF(trim(COALESCE(p_student_note, '')), ''),
    NULLIF(trim(COALESCE(p_student_video_link, '')), ''),
    CASE WHEN p_mentor_id IS NOT NULL THEN 'claimed' ELSE 'queued' END,
    v_sla
  ) RETURNING id INTO v_async_id;

  IF p_mentor_id IS NOT NULL THEN
    PERFORM public.create_system_notification(
      p_mentor_id,
      'New Direct Async Roast & Fix (' || v_booking_ref || ')',
      'A candidate submitted ' || v_svc.title || ' for 48h async teardown.',
      'booking',
      'async_roast_' || v_async_id::text
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'async_review_id', v_async_id,
    'booking_id', v_booking_id,
    'booking_ref', v_booking_ref,
    'list_paise', v_svc.list_paise,
    'mentor_net_paise', v_mentor_net,
    'status', CASE WHEN p_mentor_id IS NOT NULL THEN 'claimed' ELSE 'queued' END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_async_roast_booking(UUID, public.service_code, UUID, JSONB, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_async_roast_booking(UUID, public.service_code, UUID, JSONB, TEXT, TEXT, TEXT) TO authenticated, service_role;
