-- Consolidate Resume & Profile Catalog (A01-A04 Async Roast & Fix + S02 Kept 1:1 Live Resume & ATS)
-- Scope 7-Day Fix Verification (V01, ₹149) strictly to A01-A04 Async Roast & Fix deliveries

-- 1. Update public.services catalog status & canonical prices
UPDATE public.services
SET
  is_mvp_active = false,
  is_selectable_for_mentors = false,
  updated_at = timezone('utc', now())
WHERE code IN ('S01', 'S03', 'S04');

UPDATE public.services
SET
  title = '1:1 Live Resume & ATS Strategy Call',
  mvp_display_title = '1:1 Live Resume & ATS',
  short_description = 'Live 45-minute 1:1 Google Meet session covering resume structure, ATS keywords, and live bullet rewrites.',
  full_description = 'Work live 1:1 with a verified mentor over Google Meet to rewrite impact bullets, audit ATS parser structure, and align your resume against target job descriptions.',
  format = '1:1 Live Consultation',
  duration_minutes = 45,
  list_paise = 59900,
  deliverable = 'Live bullet rewrite summary + ATS gap matrix + structured post-session rubric report.',
  is_mvp_active = true,
  is_selectable_for_mentors = true,
  updated_at = timezone('utc', now())
WHERE code = 'S02';

UPDATE public.services
SET
  list_paise = 19900,
  is_mvp_active = true,
  is_selectable_for_mentors = true,
  updated_at = timezone('utc', now())
WHERE code IN ('A01', 'A02');

UPDATE public.services
SET
  list_paise = 29900,
  is_mvp_active = true,
  is_selectable_for_mentors = true,
  updated_at = timezone('utc', now())
WHERE code = 'A03';

UPDATE public.services
SET
  list_paise = 39900,
  is_mvp_active = true,
  is_selectable_for_mentors = true,
  updated_at = timezone('utc', now())
WHERE code = 'A04';

UPDATE public.services
SET
  short_description = 'Verify your revised Resume, LinkedIn, or Portfolio within 7 days of an A01-A04 Async Roast & Fix.',
  full_description = 'Submit updated artifacts within 7 days of completing an Async Roast & Fix (A01-A04) to get per-weakness Fixed / Needs More Work verification.',
  list_paise = 14900,
  is_mvp_active = true,
  is_selectable_for_mentors = false,
  updated_at = timezone('utc', now())
WHERE code = 'V01';

-- 2. Grandfather existing approved mentor service qualifications from S01/S03/S04 into A01-A04
INSERT INTO public.mentor_service_approvals (
  mentor_id, service_code, status, approved_by, approved_at,
  active_for_bookings, direct_booking_enabled, smart_match_enabled,
  reviewed_at, reviewer_notes
)
SELECT
  msa.mentor_id,
  'A01'::public.service_code,
  msa.status,
  msa.approved_by,
  msa.approved_at,
  msa.active_for_bookings,
  msa.direct_booking_enabled,
  false,
  msa.reviewed_at,
  COALESCE(msa.reviewer_notes, 'Auto-migrated from approved S01 qualification')
FROM public.mentor_service_approvals msa
WHERE msa.service_code = 'S01' AND msa.status = 'approved'
ON CONFLICT (mentor_id, service_code) DO NOTHING;

INSERT INTO public.mentor_service_approvals (
  mentor_id, service_code, status, approved_by, approved_at,
  active_for_bookings, direct_booking_enabled, smart_match_enabled,
  reviewed_at, reviewer_notes
)
SELECT
  msa.mentor_id,
  'A02'::public.service_code,
  msa.status,
  msa.approved_by,
  msa.approved_at,
  msa.active_for_bookings,
  msa.direct_booking_enabled,
  false,
  msa.reviewed_at,
  COALESCE(msa.reviewer_notes, 'Auto-migrated from approved S03 qualification')
FROM public.mentor_service_approvals msa
WHERE msa.service_code = 'S03' AND msa.status = 'approved'
ON CONFLICT (mentor_id, service_code) DO NOTHING;

INSERT INTO public.mentor_service_approvals (
  mentor_id, service_code, status, approved_by, approved_at,
  active_for_bookings, direct_booking_enabled, smart_match_enabled,
  reviewed_at, reviewer_notes
)
SELECT
  msa.mentor_id,
  'A03'::public.service_code,
  msa.status,
  msa.approved_by,
  msa.approved_at,
  msa.active_for_bookings,
  msa.direct_booking_enabled,
  false,
  msa.reviewed_at,
  COALESCE(msa.reviewer_notes, 'Auto-migrated from approved S04 qualification')
FROM public.mentor_service_approvals msa
WHERE msa.service_code = 'S04' AND msa.status = 'approved'
ON CONFLICT (mentor_id, service_code) DO NOTHING;

INSERT INTO public.mentor_service_approvals (
  mentor_id, service_code, status, approved_by, approved_at,
  active_for_bookings, direct_booking_enabled, smart_match_enabled,
  reviewed_at, reviewer_notes
)
SELECT
  msa.mentor_id,
  'A04'::public.service_code,
  msa.status,
  msa.approved_by,
  msa.approved_at,
  msa.active_for_bookings,
  msa.direct_booking_enabled,
  false,
  msa.reviewed_at,
  COALESCE(msa.reviewer_notes, 'Auto-migrated from approved S02/S01 qualification')
FROM public.mentor_service_approvals msa
WHERE msa.service_code IN ('S02', 'S01') AND msa.status = 'approved'
ON CONFLICT (mentor_id, service_code) DO NOTHING;

-- 3. Extend fix_verification_requests so V01 anchors directly onto A01-A04 async_reviews
ALTER TABLE public.fix_verification_requests
  ALTER COLUMN original_report_id DROP NOT NULL;

ALTER TABLE public.fix_verification_requests
  ADD COLUMN IF NOT EXISTS original_async_review_id UUID REFERENCES public.async_reviews(id) ON DELETE CASCADE;

ALTER TABLE public.fix_verification_requests
  DROP CONSTRAINT IF EXISTS chk_fix_verify_origin;

ALTER TABLE public.fix_verification_requests
  ADD CONSTRAINT chk_fix_verify_origin
  CHECK (original_report_id IS NOT NULL OR original_async_review_id IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_fix_verify_async_review
  ON public.fix_verification_requests(original_async_review_id);

-- 4. Replace create_fix_verification_booking RPC: strictly A01-A04 only (₹149, 80/20 split)
DROP FUNCTION IF EXISTS public.create_fix_verification_booking(UUID, UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.create_fix_verification_booking(UUID, UUID, TEXT, TEXT, TEXT, UUID);

CREATE OR REPLACE FUNCTION public.create_fix_verification_booking(
  p_student_id UUID,
  p_original_report_id UUID DEFAULT NULL,
  p_revised_artifact_url TEXT DEFAULT NULL,
  p_revision_notes TEXT DEFAULT NULL,
  p_payment_reference TEXT DEFAULT NULL,
  p_original_async_review_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_async public.async_reviews%ROWTYPE;
  v_report public.session_reports%ROWTYPE;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_eligible_until TIMESTAMPTZ;
  v_priority_until TIMESTAMPTZ;
  v_existing public.fix_verification_requests%ROWTYPE;
  v_booking_id UUID;
  v_booking_ref TEXT;
  v_fix_req_id UUID;
  v_origin_booking_id UUID;
  v_origin_mentor_id UUID;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_student_id THEN
    RAISE EXCEPTION 'Unauthorized user mismatch.';
  END IF;

  IF p_original_async_review_id IS NOT NULL THEN
    SELECT * INTO v_async
    FROM public.async_reviews
    WHERE id = p_original_async_review_id
      AND student_id = p_student_id
      AND status = 'submitted'
      AND service_code IN ('A01', 'A02', 'A03', 'A04')
    LIMIT 1;

    IF v_async.id IS NULL THEN
      RAISE EXCEPTION 'Completed Async Roast & Fix (A01-A04) not found for Fix Verification.';
    END IF;

    v_eligible_until := COALESCE(v_async.submitted_at, v_async.created_at) + INTERVAL '7 days';
    IF v_now > v_eligible_until THEN
      RAISE EXCEPTION '7-day Fix Verification window has expired for this Async Roast.';
    END IF;

    SELECT * INTO v_existing
    FROM public.fix_verification_requests
    WHERE original_async_review_id = p_original_async_review_id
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

    v_origin_booking_id := v_async.booking_id;
    v_origin_mentor_id := v_async.mentor_id;
  ELSIF p_original_report_id IS NOT NULL THEN
    SELECT sr.* INTO v_report
    FROM public.session_reports sr
    JOIN public.bookings b ON b.id = sr.booking_id
    WHERE sr.id = p_original_report_id
      AND sr.student_id = p_student_id
      AND sr.report_status = 'submitted'
      AND b.service_code IN ('A01', 'A02', 'A03', 'A04')
    LIMIT 1;

    IF v_report.id IS NULL THEN
      RAISE EXCEPTION '7-Day Fix Verification (V01) is strictly available for completed A01-A04 Async Roast & Fix services.';
    END IF;

    v_eligible_until := COALESCE(v_report.submitted_at, v_report.created_at) + INTERVAL '7 days';
    IF v_now > v_eligible_until THEN
      RAISE EXCEPTION '7-day Fix Verification window has expired for this delivery.';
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

    v_origin_booking_id := v_report.booking_id;
    v_origin_mentor_id := v_report.mentor_id;
  ELSE
    RAISE EXCEPTION 'original_async_review_id is required for 7-Day Fix Verification.';
  END IF;

  IF v_origin_mentor_id IS NULL THEN
    RAISE EXCEPTION 'Original mentor could not be resolved for Fix Verification.';
  END IF;

  v_booking_ref := 'DX-FIX-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));
  v_priority_until := v_now + INTERVAL '24 hours';

  INSERT INTO public.bookings (
    booking_ref, student_id, mentor_id, service_code,
    session_start, session_end, duration_minutes, amount_paise,
    status, payment_status, payment_reference, pre_session_notes, candidate_resume_url
  ) VALUES (
    v_booking_ref, p_student_id, v_origin_mentor_id, 'V01',
    v_now, v_now + INTERVAL '24 hours', 15, 14900,
    'confirmed', 'captured', COALESCE(p_payment_reference, 'fix_' || v_booking_ref),
    COALESCE(NULLIF(trim(COALESCE(p_revision_notes, '')), ''), '7-Day Fix Verification (A01-A04)'),
    NULLIF(trim(COALESCE(p_revised_artifact_url, '')), '')
  ) RETURNING id INTO v_booking_id;

  -- Preserve 80% / 20% non-dilution split on ₹149 (14900 paise -> 11920 mentor / 2980 platform)
  INSERT INTO public.mentor_settlements (
    booking_id, mentor_id, gross_amount_paise, platform_fee_paise,
    mentor_net_paise, payout_status
  ) VALUES (
    v_booking_id, v_origin_mentor_id, 14900, 2980, 11920, 'in_escrow'
  );

  INSERT INTO public.fix_verification_requests (
    original_report_id, original_async_review_id, original_booking_id, follow_up_booking_id,
    student_id, original_mentor_id, assigned_mentor_id,
    eligible_until, priority_expires_at, status,
    revised_artifact_url, revision_notes
  ) VALUES (
    p_original_report_id, p_original_async_review_id, v_origin_booking_id, v_booking_id,
    p_student_id, v_origin_mentor_id, v_origin_mentor_id,
    v_eligible_until, v_priority_until, 'awaiting_original_mentor',
    NULLIF(trim(COALESCE(p_revised_artifact_url, '')), ''),
    NULLIF(trim(COALESCE(p_revision_notes, '')), '')
  ) RETURNING id INTO v_fix_req_id;

  PERFORM public.create_system_notification(
    v_origin_mentor_id,
    'New 7-Day Fix Verification Request (' || v_booking_ref || ')',
    'Your Async Roast student submitted revised artifacts for ₹149 verification (24h priority window).',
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

REVOKE ALL ON FUNCTION public.create_fix_verification_booking(UUID, UUID, TEXT, TEXT, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_fix_verification_booking(UUID, UUID, TEXT, TEXT, TEXT, UUID) TO authenticated, service_role;
