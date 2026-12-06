-- =============================================================================
-- DreamX Shared Student & Mentor Integration, Security & Lifecycle Migration
-- =============================================================================

-- 1. Student Profiles & Progressive Onboarding Persistence (shared identity via profiles.id)
CREATE TABLE IF NOT EXISTS public.student_profiles (
  id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  career_stage TEXT,
  education JSONB NOT NULL DEFAULT '{}'::jsonb,
  career_goals TEXT[] NOT NULL DEFAULT '{}'::text[],
  target_role TEXT,
  target_domain TEXT,
  target_company_tier TEXT,
  target_ctc_lakhs INTEGER,
  primary_challenge TEXT,
  skills TEXT[] NOT NULL DEFAULT '{}'::text[],
  interests TEXT[] NOT NULL DEFAULT '{}'::text[],
  resume_url TEXT,
  resume_file_name TEXT,
  portfolio_url TEXT,
  portfolio_not_applicable BOOLEAN NOT NULL DEFAULT false,
  github_url TEXT,
  linkedin_url TEXT,
  college_or_company TEXT,
  location TEXT,
  notification_preferences JSONB NOT NULL DEFAULT '{"booking_updates":true,"report_ready":true,"journey_reminders":true,"marketing_emails":false}'::jsonb,
  privacy_settings JSONB NOT NULL DEFAULT '{"share_resume_with_booked_mentors":true,"profile_visibility":"private"}'::jsonb,
  onboarding_step INTEGER NOT NULL DEFAULT 1,
  completed_steps INTEGER[] NOT NULL DEFAULT '{}'::integer[],
  onboarding_draft JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_student_profiles_updated_at') THEN
    CREATE TRIGGER trigger_student_profiles_updated_at
      BEFORE UPDATE ON public.student_profiles
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'student_profiles' AND policyname = 'Students view own student profile') THEN
    CREATE POLICY "Students view own student profile" ON public.student_profiles
      FOR SELECT TO authenticated
      USING (((SELECT auth.uid()) = id) OR (SELECT public.is_admin_user()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'student_profiles' AND policyname = 'Students insert own student profile') THEN
    CREATE POLICY "Students insert own student profile" ON public.student_profiles
      FOR INSERT TO authenticated
      WITH CHECK (((SELECT auth.uid()) = id) OR (SELECT public.is_admin_user()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'student_profiles' AND policyname = 'Students update own student profile') THEN
    CREATE POLICY "Students update own student profile" ON public.student_profiles
      FOR UPDATE TO authenticated
      USING (((SELECT auth.uid()) = id) OR (SELECT public.is_admin_user()))
      WITH CHECK (((SELECT auth.uid()) = id) OR (SELECT public.is_admin_user()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'student_profiles' AND policyname = 'Students delete own student profile') THEN
    CREATE POLICY "Students delete own student profile" ON public.student_profiles
      FOR DELETE TO authenticated
      USING (((SELECT auth.uid()) = id) OR (SELECT public.is_admin_user()));
  END IF;
END $$;

-- 2. Connected Career Journey Tasks (Student goals + Mentor report proposed actions)
CREATE TABLE IF NOT EXISTS public.career_journey_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'action_item',
  source_type TEXT NOT NULL DEFAULT 'student',
  source_booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  source_report_id UUID REFERENCES public.session_reports(id) ON DELETE SET NULL,
  service_code public.service_code,
  status TEXT NOT NULL DEFAULT 'accepted' CHECK (status IN ('proposed', 'accepted', 'in_progress', 'completed', 'dismissed')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  due_date DATE,
  accepted_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_career_journey_tasks_user_status
  ON public.career_journey_tasks (user_id, status, created_at DESC);

ALTER TABLE public.career_journey_tasks ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_career_journey_tasks_updated_at') THEN
    CREATE TRIGGER trigger_career_journey_tasks_updated_at
      BEFORE UPDATE ON public.career_journey_tasks
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'career_journey_tasks' AND policyname = 'Users manage own career journey tasks') THEN
    CREATE POLICY "Users manage own career journey tasks" ON public.career_journey_tasks
      FOR ALL TO authenticated
      USING (((SELECT auth.uid()) = user_id) OR (SELECT public.is_admin_user()))
      WITH CHECK (((SELECT auth.uid()) = user_id) OR (SELECT public.is_admin_user()));
  END IF;
END $$;

-- 3. Mentor Profile Extensions & Public Slug/Publication Lifecycle
ALTER TABLE public.mentor_profiles
  ADD COLUMN IF NOT EXISTS location TEXT,
  ADD COLUMN IF NOT EXISTS languages TEXT[] NOT NULL DEFAULT ARRAY['English']::text[],
  ADD COLUMN IF NOT EXISTS portfolio_url TEXT,
  ADD COLUMN IF NOT EXISTS specialization TEXT,
  ADD COLUMN IF NOT EXISTS skills TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS target_audience TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS career_goals TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS expertise_summary TEXT,
  ADD COLUMN IF NOT EXISTS notification_preferences JSONB NOT NULL DEFAULT '{"booking_updates":true,"smart_match_alerts":true,"report_sla_reminders":true}'::jsonb,
  ADD COLUMN IF NOT EXISTS slug TEXT,
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT false;

-- Backfill clean unique slugs for existing mentors safely
UPDATE public.mentor_profiles mp
SET slug = trim(both '-' FROM lower(regexp_replace(COALESCE(NULLIF(p.full_name, ''), 'mentor'), '[^a-zA-Z0-9]+', '-', 'g')))
           || '-' || substr(replace(mp.id::text, '-', ''), 1, 6)
FROM public.profiles p
WHERE p.id = mp.id
  AND (mp.slug IS NULL OR trim(mp.slug) = '');

-- Preserve live publication state for any already-approved & ready mentors
UPDATE public.mentor_profiles mp
SET is_published = true
WHERE mp.verification_status = 'approved'::public.verification_status
  AND mp.account_status = 'active'
  AND mp.is_accepting_direct_bookings = true
  AND EXISTS (
    SELECT 1 FROM public.mentor_service_approvals msa
    WHERE msa.mentor_id = mp.id
      AND msa.status = 'approved'::public.verification_status
      AND msa.active_for_bookings = true
      AND msa.direct_booking_enabled = true
  )
  AND EXISTS (
    SELECT 1 FROM public.mentor_availability_slots mas
    WHERE mas.mentor_id = mp.id AND mas.is_active = true
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_mentor_profiles_slug_unique
  ON public.mentor_profiles (lower(slug))
  WHERE slug IS NOT NULL;

CREATE OR REPLACE FUNCTION public.ensure_mentor_profile_slug()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_name TEXT;
  v_base TEXT;
BEGIN
  IF NEW.slug IS NULL OR trim(NEW.slug) = '' THEN
    SELECT full_name INTO v_name FROM public.profiles WHERE id = NEW.id;
    v_base := trim(both '-' FROM lower(regexp_replace(COALESCE(NULLIF(trim(v_name), ''), 'mentor'), '[^a-zA-Z0-9]+', '-', 'g')));
    IF v_base = '' THEN v_base := 'mentor'; END IF;
    NEW.slug := v_base || '-' || substr(replace(NEW.id::text, '-', ''), 1, 6);
  ELSE
    NEW.slug := trim(both '-' FROM lower(regexp_replace(NEW.slug, '[^a-zA-Z0-9-]+', '-', 'g')));
    IF NEW.slug = '' THEN
      NEW.slug := 'mentor-' || substr(replace(NEW.id::text, '-', ''), 1, 6);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_mentor_profiles_ensure_slug') THEN
    CREATE TRIGGER trigger_mentor_profiles_ensure_slug
      BEFORE INSERT OR UPDATE ON public.mentor_profiles
      FOR EACH ROW EXECUTE FUNCTION public.ensure_mentor_profile_slug();
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Booked mentors can view candidate resume'
  ) THEN
    CREATE POLICY "Booked mentors can view candidate resume"
      ON storage.objects
      FOR SELECT TO authenticated
      USING (
        bucket_id = 'resumes'
        AND EXISTS (
          SELECT 1
          FROM public.bookings b
          WHERE b.mentor_id = (SELECT auth.uid())
            AND b.status IN ('confirmed', 'in_progress', 'completed')
            AND (
              b.candidate_resume_url = name
              OR b.candidate_resume_url = 'storage://resumes/' || name
            )
        )
      );
  END IF;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipping storage.objects policy creation due to privilege scope.';
END $$;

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
  verification_status public.verification_status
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
    mp.verification_status
  FROM public.bookings b
  LEFT JOIN public.profiles p
    ON p.id = CASE WHEN (SELECT auth.uid()) = b.student_id THEN b.mentor_id ELSE b.student_id END
  LEFT JOIN public.mentor_profiles mp
    ON mp.id = b.mentor_id
  WHERE (
      (SELECT auth.uid()) = b.student_id
      OR (SELECT auth.uid()) = b.mentor_id
      OR (SELECT public.is_admin_user())
    )
    AND (p_booking_ids IS NULL OR b.id = ANY(p_booking_ids));
$$;

REVOKE ALL ON FUNCTION public.get_booking_counterpart_profiles(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_booking_counterpart_profiles(UUID[]) TO authenticated, service_role;

-- 4. Lock Direct Raw PII Exposure & Tighten Support Messages RLS
CREATE OR REPLACE FUNCTION public.is_approved_mentor_profile(p_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.mentor_profiles mp
    WHERE mp.id = p_uid
      AND mp.verification_status = 'approved'::public.verification_status
      AND mp.account_status = 'active'
      AND mp.is_published = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_approved_mentor_profile(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_approved_mentor_profile(UUID) TO anon, authenticated, service_role;

-- Prevent unauthenticated/non-owner SELECT of sensitive columns (email/phone/UPI/bank) on base tables;
-- public discovery & profiles read strictly whitelisted fields via SECURITY DEFINER RPCs below.
ALTER POLICY "Public can view approved mentors profile"
  ON public.profiles
  USING (((SELECT auth.uid()) = id) OR (SELECT public.is_admin_user()));

ALTER POLICY "Public can view approved mentor details"
  ON public.mentor_profiles
  USING (((SELECT auth.uid()) = id) OR (SELECT public.is_admin_user()));

ALTER POLICY "Allow read support messages"
  ON public.support_messages
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.support_tickets st
      WHERE st.id = support_messages.ticket_id
        AND (
          st.user_id = (SELECT auth.uid())
          OR st.assigned_to = (SELECT auth.uid())
          OR (SELECT public.is_admin_user())
        )
    )
  );

ALTER POLICY "Allow insert support messages"
  ON public.support_messages
  TO authenticated
  WITH CHECK (
    (sender_id = (SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.support_tickets st
      WHERE st.id = support_messages.ticket_id
        AND (
          st.user_id = (SELECT auth.uid())
          OR st.assigned_to = (SELECT auth.uid())
          OR (SELECT public.is_admin_user())
        )
    )
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'session_reports' AND policyname = 'Mentors update own draft reports'
  ) THEN
    CREATE POLICY "Mentors update own draft reports"
      ON public.session_reports
      FOR UPDATE TO authenticated
      USING (mentor_id = (SELECT auth.uid()) AND report_status = 'draft')
      WITH CHECK (mentor_id = (SELECT auth.uid()));
  END IF;
END $$;

-- Internal notification dispatcher helper
CREATE OR REPLACE FUNCTION public.create_system_notification(
  p_user_id UUID,
  p_title TEXT,
  p_body TEXT,
  p_type TEXT DEFAULT 'system',
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_user_id IS NULL THEN RETURN; END IF;
  INSERT INTO public.notifications (user_id, title, body, type, read, idempotency_key)
  VALUES (p_user_id, p_title, p_body, COALESCE(p_type, 'system'), false, p_idempotency_key)
  ON CONFLICT (idempotency_key) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.create_system_notification(UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_system_notification(UUID, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- 5. Sync handle_new_user & auto_confirm_user
CREATE OR REPLACE FUNCTION public.auto_confirm_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.email_confirmed_at := COALESCE(NEW.email_confirmed_at, now());
  NEW.confirmation_token := '';
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role public.user_role := 'student'::public.user_role;
  v_name TEXT;
  v_phone TEXT;
BEGIN
  IF NEW.raw_user_meta_data->>'role' = 'mentor' THEN
    v_role := 'mentor'::public.user_role;
  ELSE
    v_role := 'student'::public.user_role;
  END IF;

  v_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''),
    split_part(NEW.email, '@', 1)
  );
  v_phone := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'phone', '')), '');

  PERFORM set_config('app.trusted_rpc', 'true', true);

  INSERT INTO public.profiles (id, role, full_name, email, phone, avatar_url)
  VALUES (NEW.id, v_role, v_name, NEW.email, v_phone, NEW.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO UPDATE SET
    full_name = COALESCE(NULLIF(trim(EXCLUDED.full_name), ''), public.profiles.full_name),
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url),
    updated_at = timezone('utc'::text, now());

  IF v_role = 'student'::public.user_role THEN
    INSERT INTO public.student_profiles (id)
    VALUES (NEW.id)
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  BEGIN
    INSERT INTO public.profiles (id, role, full_name, email)
    VALUES (NEW.id, 'student'::public.user_role, COALESCE(NEW.email, 'User'), NEW.email)
    ON CONFLICT (id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NEW;
END;
$$;

-- 6. Hardened Assessment-Free Student Onboarding RPC (preserves all fields across profiles + student_profiles)
CREATE OR REPLACE FUNCTION public.submit_student_profile_onboarding(
  p_user_id UUID,
  p_segment TEXT,
  p_target_role TEXT,
  p_target_company_tier TEXT,
  p_target_ctc INTEGER DEFAULT NULL,
  p_linkedin_url TEXT DEFAULT NULL,
  p_github_url TEXT DEFAULT NULL,
  p_overall_score NUMERIC DEFAULT NULL,
  p_dimension_scores JSONB DEFAULT NULL,
  p_full_name TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL,
  p_location TEXT DEFAULT NULL,
  p_education JSONB DEFAULT '{}'::jsonb,
  p_career_goals TEXT[] DEFAULT '{}'::text[],
  p_target_domain TEXT DEFAULT NULL,
  p_skills TEXT[] DEFAULT '{}'::text[],
  p_interests TEXT[] DEFAULT '{}'::text[],
  p_resume_url TEXT DEFAULT NULL,
  p_resume_file_name TEXT DEFAULT NULL,
  p_portfolio_url TEXT DEFAULT NULL,
  p_college_or_company TEXT DEFAULT NULL,
  p_primary_challenge TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_segment public.candidate_segment;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch.';
  END IF;

  BEGIN
    v_segment := p_segment::public.candidate_segment;
  EXCEPTION WHEN OTHERS THEN
    v_segment := 'early_career'::public.candidate_segment;
  END;

  PERFORM set_config('app.trusted_rpc', 'true', true);

  UPDATE public.profiles
  SET role = CASE WHEN role = 'admin'::public.user_role THEN 'admin'::public.user_role ELSE 'student'::public.user_role END,
      full_name = COALESCE(NULLIF(trim(p_full_name), ''), full_name),
      phone = COALESCE(NULLIF(trim(p_phone), ''), phone),
      onboarding_completed = true,
      segment = v_segment,
      target_role = COALESCE(NULLIF(trim(p_target_role), ''), target_role),
      target_company_tier = COALESCE(NULLIF(trim(p_target_company_tier), ''), target_company_tier),
      linkedin_url = COALESCE(NULLIF(trim(p_linkedin_url), ''), linkedin_url),
      github_url = COALESCE(NULLIF(trim(p_github_url), ''), github_url),
      updated_at = timezone('utc'::text, now())
  WHERE id = p_user_id;

  INSERT INTO public.student_profiles (
    id, career_stage, education, career_goals, target_role, target_domain,
    target_company_tier, target_ctc_lakhs, primary_challenge, skills, interests,
    resume_url, resume_file_name, portfolio_url, github_url, linkedin_url,
    college_or_company, location, onboarding_step, completed_steps, updated_at
  ) VALUES (
    p_user_id, v_segment::text, COALESCE(p_education, '{}'::jsonb), COALESCE(p_career_goals, '{}'::text[]),
    NULLIF(trim(COALESCE(p_target_role, '')), ''), NULLIF(trim(COALESCE(p_target_domain, '')), ''),
    NULLIF(trim(COALESCE(p_target_company_tier, '')), ''), p_target_ctc, NULLIF(trim(COALESCE(p_primary_challenge, '')), ''),
    COALESCE(p_skills, '{}'::text[]), COALESCE(p_interests, '{}'::text[]),
    NULLIF(trim(COALESCE(p_resume_url, '')), ''), NULLIF(trim(COALESCE(p_resume_file_name, '')), ''),
    NULLIF(trim(COALESCE(p_portfolio_url, '')), ''), NULLIF(trim(COALESCE(p_github_url, '')), ''),
    NULLIF(trim(COALESCE(p_linkedin_url, '')), ''), NULLIF(trim(COALESCE(p_college_or_company, '')), ''),
    NULLIF(trim(COALESCE(p_location, '')), ''), 10, ARRAY[1,2,3,4,5,6,7,8,9,10], timezone('utc'::text, now())
  )
  ON CONFLICT (id) DO UPDATE SET
    career_stage = EXCLUDED.career_stage,
    education = CASE WHEN EXCLUDED.education != '{}'::jsonb THEN EXCLUDED.education ELSE public.student_profiles.education END,
    career_goals = CASE WHEN array_length(EXCLUDED.career_goals, 1) > 0 THEN EXCLUDED.career_goals ELSE public.student_profiles.career_goals END,
    target_role = COALESCE(EXCLUDED.target_role, public.student_profiles.target_role),
    target_domain = COALESCE(EXCLUDED.target_domain, public.student_profiles.target_domain),
    target_company_tier = COALESCE(EXCLUDED.target_company_tier, public.student_profiles.target_company_tier),
    target_ctc_lakhs = COALESCE(EXCLUDED.target_ctc_lakhs, public.student_profiles.target_ctc_lakhs),
    primary_challenge = COALESCE(EXCLUDED.primary_challenge, public.student_profiles.primary_challenge),
    skills = CASE WHEN array_length(EXCLUDED.skills, 1) > 0 THEN EXCLUDED.skills ELSE public.student_profiles.skills END,
    interests = CASE WHEN array_length(EXCLUDED.interests, 1) > 0 THEN EXCLUDED.interests ELSE public.student_profiles.interests END,
    resume_url = COALESCE(EXCLUDED.resume_url, public.student_profiles.resume_url),
    resume_file_name = COALESCE(EXCLUDED.resume_file_name, public.student_profiles.resume_file_name),
    portfolio_url = COALESCE(EXCLUDED.portfolio_url, public.student_profiles.portfolio_url),
    github_url = COALESCE(EXCLUDED.github_url, public.student_profiles.github_url),
    linkedin_url = COALESCE(EXCLUDED.linkedin_url, public.student_profiles.linkedin_url),
    college_or_company = COALESCE(EXCLUDED.college_or_company, public.student_profiles.college_or_company),
    location = COALESCE(EXCLUDED.location, public.student_profiles.location),
    onboarding_step = 10,
    completed_steps = ARRAY[1,2,3,4,5,6,7,8,9,10],
    updated_at = timezone('utc'::text, now());

  INSERT INTO public.career_journey_events (user_id, title, description, category, metadata)
  VALUES (
    p_user_id,
    'Student Onboarding Completed',
    'Career profile, target role, and goals configured. Baseline 8-D readiness assessment remains available anytime from the Readiness tab.',
    'milestone',
    jsonb_build_object('career_stage', v_segment::text, 'target_role', p_target_role, 'target_domain', p_target_domain)
  );

  PERFORM public.create_system_notification(
    p_user_id,
    'Welcome to DreamX',
    'Your student profile is active. Explore verified mentors or take the optional 8-Dimension Readiness check.',
    'onboarding',
    'student_onboarding_' || p_user_id::text
  );

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_user_id,
    'onboarding_completed', true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_student_profile_onboarding(UUID, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, NUMERIC, JSONB, TEXT, TEXT, TEXT, JSONB, TEXT[], TEXT, TEXT[], TEXT[], TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_student_profile_onboarding(UUID, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, NUMERIC, JSONB, TEXT, TEXT, TEXT, JSONB, TEXT[], TEXT, TEXT[], TEXT[], TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_student_onboarding(
  p_user_id UUID,
  p_segment TEXT,
  p_target_role TEXT,
  p_target_company_tier TEXT,
  p_target_ctc INTEGER,
  p_linkedin_url TEXT,
  p_github_url TEXT,
  p_overall_score NUMERIC,
  p_dimension_scores JSONB
)
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.submit_student_profile_onboarding(
    p_user_id, p_segment, p_target_role, p_target_company_tier,
    p_target_ctc, p_linkedin_url, p_github_url, p_overall_score, p_dimension_scores
  );
$$;

-- 7. Public Mentor Directory & Profile RPCs (Zero PII leaks, Slug + UUID resolution, Genuine 403/404 status)
CREATE OR REPLACE FUNCTION public.get_public_mentor_directory()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result JSONB := '[]'::jsonb;
BEGIN
  SELECT COALESCE(jsonb_agg(row_json ORDER BY is_verified_featured DESC, completed_sessions_count DESC, rating DESC), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT jsonb_build_object(
      'id', mp.id,
      'slug', mp.slug,
      'name', COALESCE(NULLIF(p.full_name, ''), 'Accredited Mentor'),
      'avatarUrl', p.avatar_url,
      'employer', COALESCE(NULLIF(mp.verified_company, ''), mp.current_employer),
      'jobTitle', mp.job_title,
      'headline', mp.headline,
      'bio', mp.bio,
      'location', mp.location,
      'languages', mp.languages,
      'experienceYears', mp.years_of_experience,
      'domains', mp.domains,
      'skills', mp.skills,
      'specialization', mp.specialization,
      'rating', COALESCE(mp.rating, 0),
      'reviewsCount', COALESCE(mp.reviews_count, 0),
      'completedSessionsCount', COALESCE(mp.completed_sessions_count, 0),
      'slaComplianceRate', COALESCE(mp.sla_compliance_rate, 100),
      'isAdvanced', mp.advancement_status IN ('approved', 'partially_approved'),
      'isVerifiedFeatured', mp.is_verified_featured,
      'approvedServiceCodes', (
        SELECT COALESCE(array_agg(msa.service_code ORDER BY msa.service_code), ARRAY[]::public.service_code[])
        FROM public.mentor_service_approvals msa
        WHERE msa.mentor_id = mp.id
          AND msa.status = 'approved'::public.verification_status
          AND msa.active_for_bookings = true
          AND msa.direct_booking_enabled = true
      ),
      'customServiceCount', (
        SELECT COUNT(*) FROM public.mentor_custom_services mcs
        WHERE mcs.mentor_id = mp.id AND mcs.is_active = true
      ),
      'minPricePaise', COALESCE((
        SELECT MIN(COALESCE(mcp.custom_price_paise, s.list_paise))
        FROM public.mentor_service_approvals msa
        JOIN public.services s ON s.code = msa.service_code
        LEFT JOIN public.mentor_custom_pricing mcp
          ON mcp.mentor_id = mp.id
         AND mcp.service_code = msa.service_code
         AND mcp.is_active = true
         AND mp.advancement_status IN ('approved', 'partially_approved')
        WHERE msa.mentor_id = mp.id
          AND msa.status = 'approved'::public.verification_status
          AND msa.active_for_bookings = true
          AND msa.direct_booking_enabled = true
      ), 99900)
    ) AS row_json,
    mp.is_verified_featured,
    mp.completed_sessions_count,
    mp.rating
    FROM public.mentor_profiles mp
    JOIN public.profiles p ON p.id = mp.id
    WHERE mp.verification_status = 'approved'::public.verification_status
      AND mp.account_status = 'active'
      AND p.account_status = 'active'
      AND mp.is_accepting_direct_bookings = true
      AND mp.is_published = true
      AND EXISTS (
        SELECT 1 FROM public.mentor_service_approvals msa
        WHERE msa.mentor_id = mp.id
          AND msa.status = 'approved'::public.verification_status
          AND msa.active_for_bookings = true
          AND msa.direct_booking_enabled = true
      )
      AND EXISTS (
        SELECT 1 FROM public.mentor_availability_slots mas
        WHERE mas.mentor_id = mp.id AND mas.is_active = true
      )
  ) sub;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_mentor_directory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_mentor_directory() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_public_mentor_profile(p_identifier TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean TEXT := trim(COALESCE(p_identifier, ''));
  v_mentor_id UUID := NULL;
  v_profile RECORD;
  v_mp RECORD;
  v_viewer_id UUID := auth.uid();
  v_is_owner BOOLEAN := false;
  v_is_admin BOOLEAN := false;
  v_is_owner_or_admin BOOLEAN := false;
  v_has_verified_pedigree BOOLEAN := false;
  v_has_active_standing BOOLEAN := false;
  v_has_active_service BOOLEAN := false;
  v_has_active_slots BOOLEAN := false;
  v_is_published BOOLEAN := false;
  v_services JSONB := '[]'::jsonb;
  v_custom_services JSONB := '[]'::jsonb;
  v_slots JSONB := '[]'::jsonb;
  v_exceptions JSONB := '[]'::jsonb;
  v_busy_windows JSONB := '[]'::jsonb;
  v_work JSONB := '[]'::jsonb;
  v_edu JSONB := '[]'::jsonb;
  v_reviews JSONB := '[]'::jsonb;
  v_completed_count INTEGER := 0;
BEGIN
  IF v_clean = '' THEN
    RETURN jsonb_build_object('access_status', 'not_found');
  END IF;

  IF v_clean ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_mentor_id := v_clean::uuid;
  ELSE
    SELECT id INTO v_mentor_id
    FROM public.mentor_profiles
    WHERE lower(slug) = lower(v_clean)
    LIMIT 1;
  END IF;

  IF v_mentor_id IS NULL THEN
    RETURN jsonb_build_object('access_status', 'not_found');
  END IF;

  SELECT id, full_name, avatar_url, account_status, linkedin_url
  INTO v_profile
  FROM public.profiles
  WHERE id = v_mentor_id;

  SELECT id, slug, current_employer, verified_company, job_title, years_of_experience,
         verification_status, account_status, advancement_status, bio, headline, domains,
         skills, specialization, languages, location, linkedin_url, portfolio_url,
         sla_compliance_rate, completed_sessions_count, rating, reviews_count,
         is_accepting_direct_bookings, is_accepting_smart_match, is_published
  INTO v_mp
  FROM public.mentor_profiles
  WHERE id = v_mentor_id;

  IF v_profile.id IS NULL OR v_mp.id IS NULL THEN
    RETURN jsonb_build_object('access_status', 'not_found');
  END IF;

  v_is_owner := (v_viewer_id IS NOT NULL AND v_viewer_id = v_mentor_id);
  IF v_viewer_id IS NOT NULL THEN
    v_is_admin := public.is_admin_user();
  END IF;
  v_is_owner_or_admin := v_is_owner OR v_is_admin;

  v_has_verified_pedigree := (v_mp.verification_status = 'approved'::public.verification_status);
  v_has_active_standing := (v_mp.account_status = 'active' AND v_profile.account_status = 'active');

  SELECT EXISTS (
    SELECT 1 FROM public.mentor_service_approvals msa
    WHERE msa.mentor_id = v_mentor_id
      AND msa.status = 'approved'::public.verification_status
      AND msa.active_for_bookings = true
      AND msa.direct_booking_enabled = true
  ) INTO v_has_active_service;

  SELECT EXISTS (
    SELECT 1 FROM public.mentor_availability_slots mas
    WHERE mas.mentor_id = v_mentor_id AND mas.is_active = true
  ) INTO v_has_active_slots;

  v_is_published := v_has_verified_pedigree
    AND v_has_active_standing
    AND v_has_active_service
    AND v_has_active_slots
    AND v_mp.is_accepting_direct_bookings
    AND v_mp.is_published;

  IF NOT v_is_published AND NOT v_is_owner_or_admin THEN
    RETURN jsonb_build_object(
      'access_status', 'forbidden',
      'mentor_id', v_mentor_id,
      'reason', CASE
        WHEN NOT v_has_active_standing THEN 'This mentor account is currently suspended or inactive.'
        WHEN NOT v_has_verified_pedigree THEN 'This mentor profile is still undergoing pedigree verification.'
        WHEN NOT v_mp.is_published THEN 'This mentor has not published their profile yet.'
        ELSE 'This mentor profile does not yet have active services and availability for public booking.'
      END
    );
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'code', msa.service_code,
    'title', COALESCE(s.mvp_display_title, s.title),
    'durationMinutes', s.duration_minutes,
    'pricePaise', COALESCE(mcp.custom_price_paise, s.list_paise),
    'isCustomPriced', (mcp.custom_price_paise IS NOT NULL),
    'deliverable', s.deliverable,
    'isActiveForBookings', (msa.active_for_bookings AND msa.direct_booking_enabled)
  ) ORDER BY msa.service_code), '[]'::jsonb)
  INTO v_services
  FROM public.mentor_service_approvals msa
  JOIN public.services s ON s.code = msa.service_code
  LEFT JOIN public.mentor_custom_pricing mcp
    ON mcp.mentor_id = v_mentor_id
   AND mcp.service_code = msa.service_code
   AND mcp.is_active = true
   AND v_mp.advancement_status IN ('approved', 'partially_approved')
  WHERE msa.mentor_id = v_mentor_id
    AND msa.status = 'approved'::public.verification_status
    AND ((NOT v_is_published) OR (msa.active_for_bookings = true AND msa.direct_booking_enabled = true));

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'code', 'S09',
    'customServiceId', mcs.id,
    'title', mcs.title,
    'durationMinutes', mcs.duration_minutes,
    'pricePaise', mcs.price_paise,
    'isCustomPriced', true,
    'deliverable', mcs.deliverable_spec,
    'isActiveForBookings', mcs.is_active
  )), '[]'::jsonb)
  INTO v_custom_services
  FROM public.mentor_custom_services mcs
  WHERE mcs.mentor_id = v_mentor_id AND mcs.is_active = true;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', mas.id,
    'dayOfWeek', mas.day_of_week,
    'startTime', to_char(mas.start_time, 'HH24:MI'),
    'endTime', to_char(mas.end_time, 'HH24:MI'),
    'timezone', mas.timezone
  ) ORDER BY mas.day_of_week, mas.start_time), '[]'::jsonb)
  INTO v_slots
  FROM public.mentor_availability_slots mas
  WHERE mas.mentor_id = v_mentor_id AND mas.is_active = true;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'exceptionDate', mae.exception_date,
    'exceptionType', mae.exception_type,
    'startTime', CASE WHEN mae.start_time IS NOT NULL THEN to_char(mae.start_time, 'HH24:MI') ELSE NULL END,
    'endTime', CASE WHEN mae.end_time IS NOT NULL THEN to_char(mae.end_time, 'HH24:MI') ELSE NULL END
  )), '[]'::jsonb)
  INTO v_exceptions
  FROM public.mentor_availability_exceptions mae
  WHERE mae.mentor_id = v_mentor_id
    AND mae.exception_date >= (timezone('Asia/Kolkata', now()))::date;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'sessionStart', b.session_start,
    'sessionEnd', b.session_end
  )), '[]'::jsonb)
  INTO v_busy_windows
  FROM public.bookings b
  WHERE b.mentor_id = v_mentor_id
    AND b.session_end > now()
    AND (
      b.status IN ('confirmed', 'in_progress')
      OR (b.status = 'held' AND (b.hold_expires_at IS NULL OR b.hold_expires_at > now()))
    );

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'company', mwe.company_name,
    'role', mwe.role_title,
    'startYear', mwe.start_year,
    'endYear', mwe.end_year,
    'isCurrent', mwe.is_current
  ) ORDER BY mwe.sort_order), '[]'::jsonb)
  INTO v_work
  FROM public.mentor_work_experiences mwe
  WHERE mwe.mentor_id = v_mentor_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'institution', me.institution_name,
    'degree', me.degree,
    'field', me.field_of_study,
    'graduationYear', me.graduation_year
  ) ORDER BY me.sort_order), '[]'::jsonb)
  INTO v_edu
  FROM public.mentor_education me
  WHERE me.mentor_id = v_mentor_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', sf.id,
    'rating', sf.rating,
    'comment', sf.feedback_text,
    'createdAt', sf.created_at
  ) ORDER BY sf.created_at DESC), '[]'::jsonb)
  INTO v_reviews
  FROM (
    SELECT id, rating, feedback_text, created_at
    FROM public.session_feedback
    WHERE mentor_id = v_mentor_id
    ORDER BY created_at DESC
    LIMIT 20
  ) sf;

  SELECT COUNT(*)::INTEGER INTO v_completed_count
  FROM public.bookings
  WHERE mentor_id = v_mentor_id AND status = 'completed';

  RETURN jsonb_build_object(
    'access_status', CASE WHEN v_is_published THEN 'published' ELSE 'owner_preview' END,
    'mentor', jsonb_build_object(
      'id', v_mp.id,
      'slug', v_mp.slug,
      'name', COALESCE(NULLIF(v_profile.full_name, ''), 'DreamX Mentor'),
      'avatarUrl', v_profile.avatar_url,
      'employer', COALESCE(NULLIF(v_mp.verified_company, ''), v_mp.current_employer),
      'jobTitle', v_mp.job_title,
      'headline', v_mp.headline,
      'bio', v_mp.bio,
      'location', v_mp.location,
      'languages', v_mp.languages,
      'linkedinUrl', COALESCE(v_mp.linkedin_url, v_profile.linkedin_url),
      'portfolioUrl', v_mp.portfolio_url,
      'experienceYears', v_mp.years_of_experience,
      'domains', COALESCE(v_mp.domains, '{}'::text[]),
      'skills', COALESCE(v_mp.skills, '{}'::text[]),
      'specialization', v_mp.specialization,
      'verificationStatus', v_mp.verification_status,
      'accountStatus', v_mp.account_status,
      'isAdvanced', v_mp.advancement_status IN ('approved', 'partially_approved'),
      'slaComplianceRate', COALESCE(v_mp.sla_compliance_rate, 100),
      'completedSessionsCount', GREATEST(v_completed_count, COALESCE(v_mp.completed_sessions_count, 0)),
      'rating', COALESCE(v_mp.rating, 0),
      'reviewsCount', COALESCE(v_mp.reviews_count, 0),
      'isPublished', v_is_published,
      'isPreviewOnly', NOT v_is_published,
      'hasVerifiedPedigree', v_has_verified_pedigree,
      'hasActiveStanding', v_has_active_standing,
      'hasActiveService', v_has_active_service,
      'hasActiveSlots', v_has_active_slots,
      'mentorPublishedToggle', v_mp.is_published,
      'isAcceptingDirectBookings', v_mp.is_accepting_direct_bookings,
      'services', v_services || v_custom_services,
      'slots', v_slots,
      'exceptions', v_exceptions,
      'busyWindows', v_busy_windows,
      'workExperiences', v_work,
      'education', v_edu,
      'reviews', v_reviews
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_mentor_profile(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_mentor_profile(TEXT) TO anon, authenticated, service_role;

-- 8. Authoritative Non-Diluted Settlement Math + Shared Booking/Payment/Report/Feedback RPCs
CREATE OR REPLACE FUNCTION public.compute_authoritative_mentor_settlement(
  p_mentor_id UUID,
  p_service_code public.service_code,
  p_paid_paise BIGINT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_list_paise BIGINT;
  v_custom_paise BIGINT := NULL;
  v_gross_paise BIGINT;
  v_mentor_net_paise BIGINT;
  v_platform_fee_paise BIGINT;
BEGIN
  SELECT list_paise INTO v_list_paise FROM public.services WHERE code = p_service_code;

  SELECT mcp.custom_price_paise INTO v_custom_paise
  FROM public.mentor_custom_pricing mcp
  JOIN public.mentor_profiles mp ON mp.id = mcp.mentor_id
  WHERE mcp.mentor_id = p_mentor_id
    AND mcp.service_code = p_service_code
    AND mcp.is_active = true
    AND mp.advancement_status IN ('approved', 'partially_approved')
    AND mp.account_status = 'active'
  LIMIT 1;

  v_gross_paise := COALESCE(v_custom_paise, v_list_paise, p_paid_paise);
  v_mentor_net_paise := ROUND(v_gross_paise * 0.80);
  v_platform_fee_paise := GREATEST(0, COALESCE(p_paid_paise, v_gross_paise) - v_mentor_net_paise);

  RETURN jsonb_build_object(
    'gross_paise', v_gross_paise,
    'mentor_net_paise', v_mentor_net_paise,
    'platform_fee_paise', v_platform_fee_paise
  );
END;
$$;

REVOKE ALL ON FUNCTION public.compute_authoritative_mentor_settlement(UUID, public.service_code, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.compute_authoritative_mentor_settlement(UUID, public.service_code, BIGINT) TO authenticated, service_role;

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

  SELECT verification_status, account_status, is_accepting_direct_bookings, is_published
  INTO v_mentor
  FROM public.mentor_profiles WHERE id = p_mentor_id;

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
      AND exception_type = 'blocked'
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

CREATE OR REPLACE FUNCTION public.confirm_booking_payment(
  p_booking_id UUID,
  p_payment_reference TEXT,
  p_meeting_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_booking RECORD;
  v_settlement JSONB;
  v_gross_paise BIGINT;
  v_mentor_net_paise BIGINT;
  v_platform_cut_paise BIGINT;
BEGIN
  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF v_booking IS NULL THEN
    RAISE EXCEPTION 'Booking not found.';
  END IF;

  IF auth.uid() IS NOT NULL
     AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role'
     AND auth.uid() != v_booking.student_id
     AND NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'Unauthorized: cannot confirm booking belonging to another student.';
  END IF;

  IF v_booking.status = 'confirmed' AND v_booking.payment_status = 'captured' THEN
    RETURN jsonb_build_object(
      'success', true,
      'booking_id', p_booking_id,
      'booking_ref', v_booking.booking_ref,
      'status', 'confirmed',
      'payment_status', 'captured',
      'idempotent', true
    );
  END IF;

  IF v_booking.status != 'held' AND v_booking.status != 'draft' THEN
    RAISE EXCEPTION 'Invalid booking state transition from % to confirmed.', v_booking.status;
  END IF;

  IF v_booking.hold_expires_at IS NOT NULL AND v_booking.hold_expires_at < timezone('utc'::text, now()) THEN
    UPDATE public.bookings SET status = 'cancelled', updated_at = timezone('utc'::text, now()) WHERE id = p_booking_id;
    RAISE EXCEPTION 'Hold expired: This slot reservation has timed out.';
  END IF;

  UPDATE public.bookings
  SET status = 'confirmed',
      payment_status = 'captured',
      payment_reference = p_payment_reference,
      meeting_url = COALESCE(p_meeting_url, meeting_url, 'https://meet.google.com/dxm-' || SUBSTRING(MD5(p_booking_id::text) FROM 1 FOR 7)),
      hold_expires_at = NULL,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_booking_id;

  v_settlement := public.compute_authoritative_mentor_settlement(
    v_booking.mentor_id,
    v_booking.service_code,
    v_booking.amount_paise
  );
  v_gross_paise := (v_settlement->>'gross_paise')::BIGINT;
  v_mentor_net_paise := (v_settlement->>'mentor_net_paise')::BIGINT;
  v_platform_cut_paise := (v_settlement->>'platform_fee_paise')::BIGINT;

  INSERT INTO public.payment_transactions (
    booking_id, provider, provider_order_id, provider_payment_id, idempotency_key,
    amount_paise, currency, status
  ) VALUES (
    p_booking_id, 'checkout_confirm', v_booking.booking_ref, p_payment_reference,
    'confirm_' || p_booking_id::text, v_booking.amount_paise, 'INR', 'captured'
  ) ON CONFLICT (idempotency_key) DO NOTHING;

  INSERT INTO public.mentor_settlements (
    mentor_id, booking_id, gross_amount_paise, platform_fee_paise, tds_deduction_paise, net_payout_paise, payout_status
  ) VALUES (
    v_booking.mentor_id, p_booking_id, v_gross_paise, v_platform_cut_paise, 0, v_mentor_net_paise, 'in_escrow'
  ) ON CONFLICT (booking_id) DO NOTHING;

  INSERT INTO public.audit_logs (
    actor_id, action, target_type, target_id, reason_code, metadata
  ) VALUES (
    v_booking.student_id, 'BOOKING_CONFIRMED', 'booking', p_booking_id::text, 'PAYMENT_CAPTURED',
    jsonb_build_object(
      'payment_reference', p_payment_reference,
      'amount_paise', v_booking.amount_paise,
      'mentor_net_paise', v_mentor_net_paise,
      'service_code', v_booking.service_code,
      'mentor_id', v_booking.mentor_id
    )
  );

  PERFORM public.create_system_notification(
    v_booking.student_id,
    'Booking Confirmed (' || v_booking.booking_ref || ')',
    'Your session for ' || v_booking.service_code::text || ' is confirmed and escrow-protected.',
    'booking',
    'booking_confirmed_student_' || p_booking_id::text
  );

  PERFORM public.create_system_notification(
    v_booking.mentor_id,
    'New Confirmed Session (' || v_booking.booking_ref || ')',
    'A student confirmed a ' || v_booking.service_code::text || ' session with you. View preparation notes in your Bookings tab.',
    'booking',
    'booking_confirmed_mentor_' || p_booking_id::text
  );

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', p_booking_id,
    'booking_ref', v_booking.booking_ref,
    'status', 'confirmed',
    'payment_status', 'captured'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.process_payment_webhook(
  p_idempotency_key TEXT,
  p_booking_id UUID,
  p_provider TEXT,
  p_provider_order_id TEXT,
  p_provider_payment_id TEXT,
  p_amount_paise BIGINT,
  p_status TEXT,
  p_signature TEXT,
  p_raw_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing_tx RECORD;
  v_booking RECORD;
  v_settlement JSONB;
  v_new_tx_id UUID;
BEGIN
  SELECT * INTO v_existing_tx FROM public.payment_transactions WHERE idempotency_key = p_idempotency_key;
  IF v_existing_tx IS NOT NULL THEN
    RETURN jsonb_build_object(
      'status', 'already_processed',
      'transaction_id', v_existing_tx.id,
      'message', 'Duplicate webhook event ignored safely (Idempotent).'
    );
  END IF;

  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF v_booking IS NULL THEN
    RAISE EXCEPTION 'Booking not found for payment processing.';
  END IF;

  INSERT INTO public.payment_transactions (
    booking_id, provider, provider_order_id, provider_payment_id,
    idempotency_key, amount_paise, status, webhook_signature, raw_payload
  ) VALUES (
    p_booking_id, p_provider, p_provider_order_id, p_provider_payment_id,
    p_idempotency_key, p_amount_paise, p_status, p_signature, p_raw_payload
  ) RETURNING id INTO v_new_tx_id;

  IF p_status = 'captured' THEN
    PERFORM public.confirm_booking_payment(
      p_booking_id,
      p_provider_payment_id,
      'https://meet.google.com/dxm-' || SUBSTRING(MD5(p_booking_id::text) FROM 1 FOR 7)
    );

    v_settlement := public.compute_authoritative_mentor_settlement(
      v_booking.mentor_id,
      v_booking.service_code,
      GREATEST(p_amount_paise, 0)
    );

    INSERT INTO public.mentor_settlements (
      mentor_id, booking_id, gross_amount_paise, platform_fee_paise, tds_deduction_paise, net_payout_paise, payout_status
    ) VALUES (
      v_booking.mentor_id,
      p_booking_id,
      (v_settlement->>'gross_paise')::BIGINT,
      (v_settlement->>'platform_fee_paise')::BIGINT,
      0,
      (v_settlement->>'mentor_net_paise')::BIGINT,
      'in_escrow'
    ) ON CONFLICT (booking_id) DO NOTHING;
  ELSIF p_status = 'failed' THEN
    UPDATE public.bookings
    SET payment_status = 'failed', updated_at = timezone('utc'::text, now())
    WHERE id = p_booking_id;
  END IF;

  RETURN jsonb_build_object(
    'status', 'success',
    'transaction_id', v_new_tx_id,
    'booking_id', p_booking_id,
    'payment_status', p_status
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.process_payment_webhook(
  p_booking_id UUID,
  p_provider TEXT,
  p_provider_order_id TEXT,
  p_provider_payment_id TEXT,
  p_idempotency_key TEXT,
  p_amount_paise BIGINT,
  p_status public.payment_status,
  p_signature TEXT,
  p_raw_payload JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.process_payment_webhook(
    p_idempotency_key,
    p_booking_id,
    p_provider,
    p_provider_order_id,
    p_provider_payment_id,
    p_amount_paise,
    p_status::text,
    p_signature,
    p_raw_payload
  );
$$;

CREATE OR REPLACE FUNCTION public.accept_smart_match_offer(
  p_request_id UUID,
  p_mentor_id UUID,
  p_session_start TIMESTAMPTZ DEFAULT NULL,
  p_session_end TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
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
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_mentor_id THEN
    RAISE EXCEPTION 'Unauthorized: cannot accept Smart Match offer for another mentor.';
  END IF;

  SELECT * INTO v_mentor FROM public.mentor_profiles WHERE id = p_mentor_id;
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
    '0x' || ENCODE(DIGEST(p_booking_id::TEXT || v_new_version::TEXT || timezone('utc'::text, now())::TEXT, 'sha256'), 'hex')
  );

  -- Recycle existing draft row in-place when finalizing so version >= 1 stays intact cleanly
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

  -- Propose Career Journey tasks from mentor action items (student explicitly reviews & accepts; never auto-completes)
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

REVOKE ALL ON FUNCTION public.submit_structured_session_report(UUID, UUID, JSONB, TEXT, TEXT[], TEXT[], JSONB, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_structured_session_report(UUID, UUID, JSONB, TEXT, TEXT[], TEXT[], JSONB, TEXT, TEXT, TEXT, JSONB) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_session_report(
  p_booking_id UUID,
  p_mentor_id UUID,
  p_rubric_scores JSONB,
  p_summary_notes TEXT,
  p_strengths TEXT[] DEFAULT '{}'::text[],
  p_growth_areas TEXT[] DEFAULT '{}'::text[],
  p_action_items JSONB DEFAULT '[]'::jsonb,
  p_deliverable_pdf_url TEXT DEFAULT NULL,
  p_deliverable_sha256 TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.submit_structured_session_report(
    p_booking_id, p_mentor_id, p_rubric_scores, p_summary_notes,
    p_strengths, p_growth_areas, p_action_items, p_deliverable_pdf_url, p_deliverable_sha256
  );
$$;

CREATE OR REPLACE FUNCTION public.submit_session_feedback(
  p_booking_id UUID,
  p_student_id UUID,
  p_rating NUMERIC,
  p_feedback_text TEXT DEFAULT NULL,
  p_recommend_to_peers BOOLEAN DEFAULT true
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

  PERFORM set_config('app.trusted_rpc', 'true', true);

  INSERT INTO public.session_feedback (
    booking_id, student_id, mentor_id, rating, feedback_text, recommend_to_peers, is_self_reported
  ) VALUES (
    p_booking_id, p_student_id, v_booking.mentor_id, p_rating, p_feedback_text, COALESCE(p_recommend_to_peers, true), TRUE
  )
  ON CONFLICT (booking_id) DO UPDATE SET
    rating = EXCLUDED.rating,
    feedback_text = EXCLUDED.feedback_text,
    recommend_to_peers = EXCLUDED.recommend_to_peers
  RETURNING id INTO v_feedback_id;

  SELECT AVG(rating), COUNT(*) INTO v_avg_rating, v_count
  FROM public.session_feedback
  WHERE mentor_id = v_booking.mentor_id;

  UPDATE public.mentor_profiles
  SET rating = ROUND(COALESCE(v_avg_rating, 0), 2),
      reviews_count = COALESCE(v_count, 0),
      updated_at = timezone('utc'::text, now())
  WHERE id = v_booking.mentor_id;

  PERFORM public.create_system_notification(
    v_booking.mentor_id,
    'New Session Review Received (' || v_booking.booking_ref || ')',
    'A student rated your ' || v_booking.service_code::text || ' session ' || p_rating::text || '/5.',
    'feedback',
    'feedback_submitted_' || v_feedback_id::text
  );

  RETURN jsonb_build_object(
    'success', true,
    'feedback_id', v_feedback_id,
    'mentor_rating_updated', ROUND(COALESCE(v_avg_rating, 0), 2),
    'reviews_count', v_count
  );
END;
$$;
