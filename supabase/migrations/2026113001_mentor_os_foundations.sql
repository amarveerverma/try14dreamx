-- =============================================================================
-- DreamX Mentor Operating System — Migration 01: Foundations, Security & Onboarding
-- (PostgreSQL 17 non-destructive idempotent migration)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Service Catalog MVP Metadata (preserving S01..S10 SKUs & existing pricing)
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS is_mvp_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_selectable_for_mentors BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS mvp_display_title TEXT;

UPDATE public.services SET is_mvp_active = true,  is_selectable_for_mentors = true,  mvp_display_title = 'Resume Review' WHERE code = 'S01';
UPDATE public.services SET is_mvp_active = true,  is_selectable_for_mentors = true,  mvp_display_title = 'ATS Resume Optimization' WHERE code = 'S02';
UPDATE public.services SET is_mvp_active = true,  is_selectable_for_mentors = true,  mvp_display_title = 'LinkedIn Profile Review' WHERE code = 'S03';
UPDATE public.services SET is_mvp_active = false, is_selectable_for_mentors = false, mvp_display_title = 'Portfolio & GitHub Review' WHERE code = 'S04';
UPDATE public.services SET is_mvp_active = true,  is_selectable_for_mentors = true,  mvp_display_title = 'Behavioral Mock Interview' WHERE code = 'S05';
UPDATE public.services SET is_mvp_active = true,  is_selectable_for_mentors = true,  mvp_display_title = 'Technical Mock Interview' WHERE code = 'S06';
UPDATE public.services SET is_mvp_active = false, is_selectable_for_mentors = false, mvp_display_title = 'Hiring Manager Mock' WHERE code = 'S07';
UPDATE public.services SET is_mvp_active = false, is_selectable_for_mentors = false, mvp_display_title = 'Salary Negotiation Advisory' WHERE code = 'S08';
UPDATE public.services SET is_mvp_active = true,  is_selectable_for_mentors = true,  mvp_display_title = 'Career Roadmap Session' WHERE code = 'S09';
UPDATE public.services SET is_mvp_active = false, is_selectable_for_mentors = false, mvp_display_title = 'Promotion Strategy' WHERE code = 'S10';

-- 2. Standing & Mentor Operating System Columns on Core Tables
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'restricted', 'suspended', 'under_review')),
  ADD COLUMN IF NOT EXISTS status_reason TEXT;

ALTER TABLE public.mentor_profiles
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'restricted', 'suspended', 'under_review')),
  ADD COLUMN IF NOT EXISTS advancement_status TEXT NOT NULL DEFAULT 'level_1' CHECK (advancement_status IN ('level_1', 'eligible', 'applied', 'approved', 'partially_approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS advancement_unlocked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_sessions_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_accepting_direct_bookings BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_accepting_smart_match BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS response_sla_minutes INTEGER DEFAULT 15,
  ADD COLUMN IF NOT EXISTS cancellation_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS no_show_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS verified_domain TEXT,
  ADD COLUMN IF NOT EXISTS verification_method TEXT CHECK (verification_method IN ('work_email_otp', 'document_upload', 'manual_override')),
  ADD COLUMN IF NOT EXISTS onboarding_step INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS payout_method TEXT DEFAULT 'upi' CHECK (payout_method IN ('upi', 'bank')),
  ADD COLUMN IF NOT EXISTS domains TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS headline TEXT,
  ADD COLUMN IF NOT EXISTS is_verified_featured BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.mentor_applications
  ADD COLUMN IF NOT EXISTS headline TEXT,
  ADD COLUMN IF NOT EXISTS reviewer_notes TEXT,
  ADD COLUMN IF NOT EXISTS internal_notes TEXT,
  ADD COLUMN IF NOT EXISTS more_info_requested_message TEXT,
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payout_method TEXT;

ALTER TABLE public.mentor_service_approvals
  ADD COLUMN IF NOT EXISTS active_for_bookings BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS direct_booking_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS smart_match_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reviewer_notes TEXT,
  ADD COLUMN IF NOT EXISTS assessment_id UUID;

UPDATE public.mentor_service_approvals
SET active_for_bookings = true,
    direct_booking_enabled = true,
    smart_match_enabled = true,
    reviewed_at = COALESCE(reviewed_at, approved_at, updated_at)
WHERE status = 'approved';

ALTER TABLE public.session_reports
  ADD COLUMN IF NOT EXISTS report_status TEXT NOT NULL DEFAULT 'submitted' CHECK (report_status IN ('draft', 'submitted', 'updated_after_review')),
  ADD COLUMN IF NOT EXISTS template_key TEXT,
  ADD COLUMN IF NOT EXISTS structured_sections JSONB DEFAULT '{}'::JSONB,
  ADD COLUMN IF NOT EXISTS draft_saved_at TIMESTAMPTZ;

-- 3. Authoritative Admin Helper (Safe against RLS recursion)
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'admin'::public.user_role
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin_user() TO authenticated, service_role;

-- 4. Corporate Verification Domain Registry
CREATE TABLE IF NOT EXISTS public.company_domains (
  domain TEXT PRIMARY KEY,
  company_name TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'tier_1' CHECK (tier IN ('faang', 'tier_1', 'unicorn', 'startup', 'blocked')),
  is_auto_verify_eligible BOOLEAN NOT NULL DEFAULT true,
  is_blocked_free_email BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.company_domains ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'company_domains' AND policyname = 'Public read company domains') THEN
    CREATE POLICY "Public read company domains" ON public.company_domains
      FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;

INSERT INTO public.company_domains (domain, company_name, tier, is_auto_verify_eligible, is_blocked_free_email) VALUES
  ('google.com', 'Google', 'faang', true, false),
  ('microsoft.com', 'Microsoft', 'faang', true, false),
  ('amazon.com', 'Amazon', 'faang', true, false),
  ('meta.com', 'Meta', 'faang', true, false),
  ('apple.com', 'Apple', 'faang', true, false),
  ('netflix.com', 'Netflix', 'faang', true, false),
  ('uber.com', 'Uber', 'tier_1', true, false),
  ('stripe.com', 'Stripe', 'tier_1', true, false),
  ('atlassian.com', 'Atlassian', 'tier_1', true, false),
  ('flipkart.com', 'Flipkart', 'unicorn', true, false),
  ('swiggy.in', 'Swiggy', 'unicorn', true, false),
  ('zomato.com', 'Zomato', 'unicorn', true, false),
  ('razorpay.com', 'Razorpay', 'unicorn', true, false),
  ('phonepe.com', 'PhonePe', 'unicorn', true, false),
  ('cred.club', 'CRED', 'unicorn', true, false),
  ('zerodha.com', 'Zerodha', 'unicorn', true, false),
  ('postman.com', 'Postman', 'unicorn', true, false),
  ('browserstack.com', 'BrowserStack', 'unicorn', true, false),
  ('adobe.com', 'Adobe', 'tier_1', true, false),
  ('salesforce.com', 'Salesforce', 'tier_1', true, false),
  ('oracle.com', 'Oracle', 'tier_1', true, false),
  ('nvidia.com', 'NVIDIA', 'tier_1', true, false),
  ('goldmansachs.com', 'Goldman Sachs', 'tier_1', true, false),
  ('jpmorgan.com', 'JPMorgan Chase', 'tier_1', true, false),
  ('mckinsey.com', 'McKinsey & Company', 'tier_1', true, false),
  ('gmail.com', 'Personal Webmail', 'blocked', false, true),
  ('googlemail.com', 'Personal Webmail', 'blocked', false, true),
  ('yahoo.com', 'Personal Webmail', 'blocked', false, true),
  ('yahoo.co.in', 'Personal Webmail', 'blocked', false, true),
  ('outlook.com', 'Personal Webmail', 'blocked', false, true),
  ('hotmail.com', 'Personal Webmail', 'blocked', false, true),
  ('live.com', 'Personal Webmail', 'blocked', false, true),
  ('icloud.com', 'Personal Webmail', 'blocked', false, true),
  ('proton.me', 'Personal Webmail', 'blocked', false, true),
  ('protonmail.com', 'Personal Webmail', 'blocked', false, true)
ON CONFLICT (domain) DO UPDATE SET
  company_name = EXCLUDED.company_name,
  tier = EXCLUDED.tier,
  is_auto_verify_eligible = EXCLUDED.is_auto_verify_eligible,
  is_blocked_free_email = EXCLUDED.is_blocked_free_email;

-- 5. Persistent Work Email OTP Challenges
CREATE TABLE IF NOT EXISTS public.work_email_otp_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  work_email TEXT NOT NULL,
  domain TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  verified_at TIMESTAMPTZ,
  is_domain_recognized BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_work_email_otp_lookup
  ON public.work_email_otp_challenges (user_id, work_email, created_at DESC);

ALTER TABLE public.work_email_otp_challenges ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'work_email_otp_challenges' AND policyname = 'Admins inspect OTP audits') THEN
    CREATE POLICY "Admins inspect OTP audits" ON public.work_email_otp_challenges
      FOR SELECT TO authenticated USING (public.is_admin_user());
  END IF;
END $$;

-- 6. Mentor 10-Step Onboarding Drafts, Work History & Education
CREATE TABLE IF NOT EXISTS public.mentor_onboarding_drafts (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  current_step INTEGER NOT NULL DEFAULT 1 CHECK (current_step BETWEEN 1 AND 10),
  completed_steps INTEGER[] NOT NULL DEFAULT '{}'::INTEGER[],
  draft_payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  last_saved_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.mentor_onboarding_drafts ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_onboarding_drafts' AND policyname = 'Mentors manage own onboarding draft') THEN
    CREATE POLICY "Mentors manage own onboarding draft" ON public.mentor_onboarding_drafts
      FOR ALL TO authenticated
      USING ((SELECT auth.uid()) = user_id)
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.mentor_work_experiences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  employment_type TEXT NOT NULL DEFAULT 'full_time',
  start_month INTEGER CHECK (start_month BETWEEN 1 AND 12),
  start_year INTEGER CHECK (start_year BETWEEN 1970 AND 2100),
  end_month INTEGER CHECK (end_month BETWEEN 1 AND 12),
  end_year INTEGER CHECK (end_year BETWEEN 1970 AND 2100),
  is_current BOOLEAN NOT NULL DEFAULT false,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_mentor_work_exp_mentor ON public.mentor_work_experiences (mentor_id, sort_order);

ALTER TABLE public.mentor_work_experiences ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_work_experiences' AND policyname = 'Public view active mentor work history') THEN
    CREATE POLICY "Public view active mentor work history" ON public.mentor_work_experiences
      FOR SELECT TO anon, authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.mentor_profiles mp
          WHERE mp.id = mentor_id AND mp.verification_status = 'approved'::public.verification_status AND mp.account_status = 'active'
        )
        OR (SELECT auth.uid()) = mentor_id
        OR public.is_admin_user()
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_work_experiences' AND policyname = 'Mentors manage own work history') THEN
    CREATE POLICY "Mentors manage own work history" ON public.mentor_work_experiences
      FOR ALL TO authenticated
      USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user())
      WITH CHECK ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.mentor_education (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  institution_name TEXT NOT NULL,
  degree TEXT NOT NULL,
  field_of_study TEXT,
  graduation_year INTEGER CHECK (graduation_year BETWEEN 1970 AND 2100),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_mentor_education_mentor ON public.mentor_education (mentor_id, sort_order);

ALTER TABLE public.mentor_education ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_education' AND policyname = 'Public view active mentor education') THEN
    CREATE POLICY "Public view active mentor education" ON public.mentor_education
      FOR SELECT TO anon, authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.mentor_profiles mp
          WHERE mp.id = mentor_id AND mp.verification_status = 'approved'::public.verification_status AND mp.account_status = 'active'
        )
        OR (SELECT auth.uid()) = mentor_id
        OR public.is_admin_user()
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_education' AND policyname = 'Mentors manage own education') THEN
    CREATE POLICY "Mentors manage own education" ON public.mentor_education
      FOR ALL TO authenticated
      USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user())
      WITH CHECK ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;

-- 7. Verification Documents, Events & Account Standing Actions
CREATE TABLE IF NOT EXISTS public.mentor_verification_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  document_category TEXT NOT NULL CHECK (document_category IN ('work_proof', 'government_id', 'degree', 'supporting')),
  document_type TEXT NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'mentor-verification',
  storage_path TEXT NOT NULL,
  original_file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  sha256_hash TEXT NOT NULL,
  masked_identifier TEXT,
  status TEXT NOT NULL DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'under_review', 'verified', 'rejected', 'purged')),
  reviewer_id UUID REFERENCES public.profiles(id),
  reviewer_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_mentor_verification_docs_mentor ON public.mentor_verification_documents (mentor_id, uploaded_at DESC);

ALTER TABLE public.mentor_verification_documents ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_verification_documents' AND policyname = 'Mentors view own verification docs') THEN
    CREATE POLICY "Mentors view own verification docs" ON public.mentor_verification_documents
      FOR SELECT TO authenticated USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_verification_documents' AND policyname = 'Mentors insert own verification docs') THEN
    CREATE POLICY "Mentors insert own verification docs" ON public.mentor_verification_documents
      FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = mentor_id AND status = 'uploaded');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_verification_documents' AND policyname = 'Admins update verification docs') THEN
    CREATE POLICY "Admins update verification docs" ON public.mentor_verification_documents
      FOR UPDATE TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.mentor_verification_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id),
  actor_role TEXT NOT NULL,
  event_type TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  notes TEXT,
  is_internal BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_mentor_verification_events_mentor ON public.mentor_verification_events (mentor_id, created_at DESC);

ALTER TABLE public.mentor_verification_events ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_verification_events' AND policyname = 'View verification timeline safely') THEN
    CREATE POLICY "View verification timeline safely" ON public.mentor_verification_events
      FOR SELECT TO authenticated
      USING (public.is_admin_user() OR ((SELECT auth.uid()) = mentor_id AND is_internal = false));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_verification_events' AND policyname = 'Insert verification events') THEN
    CREATE POLICY "Insert verification events" ON public.mentor_verification_events
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin_user() OR ((SELECT auth.uid()) = mentor_id AND is_internal = false));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.mentor_account_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id),
  action_type TEXT NOT NULL CHECK (action_type IN ('restrict', 'suspend', 'reinstate', 'place_under_review', 'appeal_submitted', 'appeal_resolved')),
  previous_status TEXT,
  new_status TEXT NOT NULL,
  reason TEXT NOT NULL,
  appeal_text TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_mentor_account_actions_mentor ON public.mentor_account_actions (mentor_id, created_at DESC);

ALTER TABLE public.mentor_account_actions ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_account_actions' AND policyname = 'View own account standing actions') THEN
    CREATE POLICY "View own account standing actions" ON public.mentor_account_actions
      FOR SELECT TO authenticated USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_account_actions' AND policyname = 'Mentors submit account appeal') THEN
    CREATE POLICY "Mentors submit account appeal" ON public.mentor_account_actions
      FOR INSERT TO authenticated
      WITH CHECK (public.is_admin_user() OR ((SELECT auth.uid()) = mentor_id AND action_type = 'appeal_submitted' AND new_status = 'under_review'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_account_actions' AND policyname = 'Admins manage account actions') THEN
    CREATE POLICY "Admins manage account actions" ON public.mentor_account_actions
      FOR UPDATE TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

-- 8. Storage Policies for Private Verification Uploads
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Mentors read own verification objects'
  ) THEN
    CREATE POLICY "Mentors read own verification objects"
      ON storage.objects FOR SELECT TO authenticated
      USING (
        bucket_id = 'mentor-verification'
        AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin_user())
      );
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Mentors update own verification objects'
  ) THEN
    CREATE POLICY "Mentors update own verification objects"
      ON storage.objects FOR UPDATE TO authenticated
      USING (
        bucket_id = 'mentor-verification'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
      )
      WITH CHECK (
        bucket_id = 'mentor-verification'
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
      );
  END IF;
END $$;

-- 9. Column-Level Escalation Guards on profiles and mentor_profiles
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role'
     AND COALESCE(current_setting('app.trusted_rpc', true), '') != 'true'
     AND NOT public.is_admin_user() THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.role = 'admin'::public.user_role THEN
        RAISE EXCEPTION 'Unauthorized: admin role cannot be self-assigned.';
      END IF;
      NEW.account_status := 'active';
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.role IS DISTINCT FROM OLD.role THEN
        RAISE EXCEPTION 'Unauthorized: profile role cannot be mutated directly by user.';
      END IF;
      IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
        RAISE EXCEPTION 'Unauthorized: account standing cannot be mutated directly by user.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_guard_profile_sensitive_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_columns();

CREATE OR REPLACE FUNCTION public.guard_mentor_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role'
     AND COALESCE(current_setting('app.trusted_rpc', true), '') != 'true'
     AND NOT public.is_admin_user() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.verification_status := 'pending'::public.verification_status;
      NEW.approved_services := ARRAY[]::public.service_code[];
      NEW.advancement_status := 'level_1';
      NEW.account_status := 'active';
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
        RAISE EXCEPTION 'Unauthorized: verification_status is server-controlled.';
      END IF;
      IF NEW.approved_services IS DISTINCT FROM OLD.approved_services THEN
        RAISE EXCEPTION 'Unauthorized: approved_services is controlled by qualification and admin review.';
      END IF;
      IF NEW.advancement_status IS DISTINCT FROM OLD.advancement_status THEN
        RAISE EXCEPTION 'Unauthorized: advancement_status is controlled by admin review.';
      END IF;
      IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
        RAISE EXCEPTION 'Unauthorized: mentor account_status is admin-controlled.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_guard_mentor_profile_sensitive_columns
  BEFORE INSERT OR UPDATE ON public.mentor_profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_mentor_profile_sensitive_columns();

ALTER POLICY "Public can view approved mentor details" ON public.mentor_profiles
  USING (verification_status = 'approved'::public.verification_status AND account_status = 'active');

-- 10. Hardened Auth & Verification RPCs
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role public.user_role := 'student'::public.user_role;
  v_name text;
  v_phone text;
BEGIN
  IF NEW.raw_user_meta_data->>'role' = 'mentor' THEN
    v_role := 'mentor'::public.user_role;
  ELSE
    v_role := 'student'::public.user_role;
  END IF;

  v_name := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    split_part(NEW.email, '@', 1)
  );
  v_phone := NEW.raw_user_meta_data->>'phone';

  PERFORM set_config('app.trusted_rpc', 'true', true);

  INSERT INTO public.profiles (id, role, full_name, email, phone, avatar_url)
  VALUES (NEW.id, v_role, v_name, NEW.email, v_phone, NEW.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url),
    updated_at = timezone('utc'::text, now());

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

CREATE OR REPLACE FUNCTION public.set_initial_oauth_role(p_role text)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_created_at timestamptz;
  v_onboarded boolean;
  v_current_role public.user_role;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  IF p_role NOT IN ('student', 'mentor') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid role');
  END IF;

  SELECT p.role, p.onboarding_completed, u.created_at
  INTO v_current_role, v_onboarded, v_created_at
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.id
  WHERE p.id = v_uid;

  IF v_current_role = 'admin'::public.user_role THEN
    RETURN jsonb_build_object('success', true, 'role', v_current_role, 'updated', false);
  END IF;

  IF v_onboarded = false AND v_created_at > (now() - interval '15 minutes') AND v_current_role != p_role::public.user_role THEN
    PERFORM set_config('app.trusted_rpc', 'true', true);

    UPDATE public.profiles
    SET role = p_role::public.user_role,
        updated_at = timezone('utc'::text, now())
    WHERE id = v_uid;

    UPDATE auth.users
    SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('role', p_role)
    WHERE id = v_uid;

    RETURN jsonb_build_object('success', true, 'role', p_role, 'updated', true);
  END IF;

  RETURN jsonb_build_object('success', true, 'role', v_current_role, 'updated', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.issue_work_email_otp_challenge(
  p_user_id UUID,
  p_work_email TEXT,
  p_domain TEXT,
  p_otp_hash TEXT,
  p_ttl_minutes INTEGER DEFAULT 10
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_recent_hour_count INTEGER;
  v_last_sent TIMESTAMPTZ;
  v_domain_row RECORD;
  v_challenge_id UUID;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch for OTP challenge.';
  END IF;

  SELECT * INTO v_domain_row FROM public.company_domains WHERE domain = lower(p_domain);
  IF v_domain_row IS NOT NULL AND v_domain_row.is_blocked_free_email THEN
    RETURN jsonb_build_object('success', false, 'code', 'FREE_WEBMAIL_REJECTED', 'error', 'Free webmail domains are not permitted for corporate work email verification.');
  END IF;

  SELECT max(last_sent_at) INTO v_last_sent
  FROM public.work_email_otp_challenges
  WHERE user_id = p_user_id AND work_email = lower(p_work_email) AND created_at > now() - interval '10 minutes';

  IF v_last_sent IS NOT NULL AND v_last_sent > now() - interval '60 seconds' THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'RESEND_COOLDOWN',
      'retry_after_seconds', GREATEST(1, CEIL(EXTRACT(EPOCH FROM ((v_last_sent + interval '60 seconds') - now())))::INTEGER),
      'error', 'Please wait before requesting another verification code.'
    );
  END IF;

  SELECT count(*) INTO v_recent_hour_count
  FROM public.work_email_otp_challenges
  WHERE user_id = p_user_id AND created_at > now() - interval '1 hour';

  IF v_recent_hour_count >= 5 THEN
    RETURN jsonb_build_object('success', false, 'code', 'RATE_LIMIT_EXCEEDED', 'error', 'Hourly OTP request limit reached (max 5 per hour).');
  END IF;

  INSERT INTO public.work_email_otp_challenges (
    user_id, work_email, domain, otp_hash, expires_at, is_domain_recognized
  ) VALUES (
    p_user_id,
    lower(p_work_email),
    lower(p_domain),
    p_otp_hash,
    timezone('utc'::text, now()) + make_interval(mins => GREATEST(1, p_ttl_minutes)),
    COALESCE(v_domain_row.is_auto_verify_eligible, false)
  ) RETURNING id INTO v_challenge_id;

  RETURN jsonb_build_object(
    'success', true,
    'challenge_id', v_challenge_id,
    'domain_recognized', COALESCE(v_domain_row.is_auto_verify_eligible, false),
    'company_name', v_domain_row.company_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.issue_work_email_otp_challenge(UUID, TEXT, TEXT, TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.issue_work_email_otp_challenge(UUID, TEXT, TEXT, TEXT, INTEGER) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.verify_work_email_otp_challenge(
  p_user_id UUID,
  p_work_email TEXT,
  p_otp_hash TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_challenge RECORD;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch.';
  END IF;

  SELECT * INTO v_challenge
  FROM public.work_email_otp_challenges
  WHERE user_id = p_user_id AND work_email = lower(p_work_email)
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_challenge IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'CHALLENGE_NOT_FOUND', 'error', 'No verification code was requested for this work email.');
  END IF;

  IF v_challenge.verified_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', true, 'verified', true, 'domain_recognized', v_challenge.is_domain_recognized, 'already_verified', true);
  END IF;

  IF timezone('utc'::text, now()) > v_challenge.expires_at THEN
    RETURN jsonb_build_object('success', false, 'code', 'OTP_EXPIRED', 'error', 'Verification code has expired. Please request a new code.');
  END IF;

  IF v_challenge.attempts >= v_challenge.max_attempts THEN
    RETURN jsonb_build_object('success', false, 'code', 'MAX_ATTEMPTS', 'error', 'Maximum verification attempts reached. Request a new code.');
  END IF;

  UPDATE public.work_email_otp_challenges
  SET attempts = attempts + 1
  WHERE id = v_challenge.id;

  IF v_challenge.otp_hash != p_otp_hash THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'INVALID_OTP',
      'remaining_attempts', GREATEST(0, v_challenge.max_attempts - (v_challenge.attempts + 1)),
      'error', 'Invalid 6-digit verification code.'
    );
  END IF;

  UPDATE public.work_email_otp_challenges
  SET verified_at = timezone('utc'::text, now())
  WHERE id = v_challenge.id;

  PERFORM set_config('app.trusted_rpc', 'true', true);

  UPDATE public.mentor_profiles
  SET work_email = lower(p_work_email),
      work_email_verified = true,
      verified_domain = v_challenge.domain,
      verification_method = 'work_email_otp',
      updated_at = timezone('utc'::text, now())
  WHERE id = p_user_id;

  INSERT INTO public.mentor_verification_events (mentor_id, actor_id, actor_role, event_type, new_status, notes, metadata)
  VALUES (
    p_user_id,
    p_user_id,
    'mentor',
    'work_email_otp_verified',
    CASE WHEN v_challenge.is_domain_recognized THEN 'verified_corporate_domain' ELSE 'domain_pending_manual_review' END,
    CASE WHEN v_challenge.is_domain_recognized
      THEN 'Corporate work email OTP verified against recognized employer domain.'
      ELSE 'Work email OTP verified, domain queued for Trust Desk manual review.'
    END,
    jsonb_build_object('domain', v_challenge.domain, 'domain_recognized', v_challenge.is_domain_recognized)
  );

  RETURN jsonb_build_object(
    'success', true,
    'verified', true,
    'domain', v_challenge.domain,
    'domain_recognized', v_challenge.is_domain_recognized
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_work_email_otp_challenge(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_work_email_otp_challenge(UUID, TEXT, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_mentor_onboarding(
  p_user_id uuid,
  p_full_name text,
  p_email text,
  p_phone text,
  p_current_employer text,
  p_job_title text,
  p_years_of_experience integer,
  p_headline text,
  p_bio text,
  p_selected_domains text[],
  p_selected_services text[],
  p_verification_track text,
  p_work_email text,
  p_email_otp_verified boolean,
  p_work_proof_file_name text,
  p_work_proof_file_url text,
  p_id_document_type text,
  p_id_document_masked text,
  p_weekly_hours integer,
  p_payout_method text,
  p_upi_id text,
  p_account_number text,
  p_ifsc_code text,
  p_linkedin_url text
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_status public.verification_status;
  v_service_codes public.service_code[];
  v_app_id uuid;
  v_combined_bio text;
  v_verified_challenge RECORD;
  v_existing_approved public.service_code[];
  v_verified_domain text := NULL;
  v_real_work_verified boolean := false;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch.';
  END IF;

  IF COALESCE(p_years_of_experience, 0) < 5 THEN
    RAISE EXCEPTION 'Minimum 5 years of professional experience required.';
  END IF;

  IF p_verification_track = 'employed' AND p_work_email IS NOT NULL AND trim(p_work_email) != '' THEN
    SELECT * INTO v_verified_challenge
    FROM public.work_email_otp_challenges
    WHERE user_id = p_user_id
      AND work_email = lower(trim(p_work_email))
      AND verified_at IS NOT NULL
    ORDER BY verified_at DESC
    LIMIT 1;

    IF v_verified_challenge IS NOT NULL THEN
      v_real_work_verified := true;
      v_verified_domain := v_verified_challenge.domain;
    END IF;
  END IF;

  IF p_verification_track = 'employed' AND v_real_work_verified AND v_verified_challenge.is_domain_recognized THEN
    v_status := 'approved'::public.verification_status;
  ELSE
    v_status := 'in_review'::public.verification_status;
  END IF;

  IF p_headline IS NOT NULL AND trim(p_headline) != '' THEN
    v_combined_bio := trim(p_headline) || ' • ' || COALESCE(p_bio, '');
  ELSE
    v_combined_bio := COALESCE(p_bio, '');
  END IF;

  SELECT COALESCE(array_agg(s::public.service_code), ARRAY[]::public.service_code[])
  INTO v_service_codes
  FROM unnest(p_selected_services) AS s;

  SELECT COALESCE(approved_services, ARRAY[]::public.service_code[])
  INTO v_existing_approved
  FROM public.mentor_profiles
  WHERE id = p_user_id;

  PERFORM set_config('app.trusted_rpc', 'true', true);

  INSERT INTO public.mentor_applications (
    user_id, full_name, email, phone, current_employer, job_title, years_of_experience,
    linkedin_url, bio, headline, domains, requested_services, work_email, work_email_verified,
    work_proof_file_name, work_proof_file_url, id_document_type, id_document_masked,
    weekly_availability_hours, payout_method, status, employment_type, submitted_at, updated_at
  ) VALUES (
    p_user_id, p_full_name, p_email, p_phone, p_current_employer, p_job_title, p_years_of_experience,
    p_linkedin_url, v_combined_bio, p_headline, COALESCE(p_selected_domains, '{}'::TEXT[]), v_service_codes,
    NULLIF(lower(trim(COALESCE(p_work_email, ''))), ''), v_real_work_verified,
    p_work_proof_file_name, p_work_proof_file_url, p_id_document_type, p_id_document_masked,
    COALESCE(p_weekly_hours, 5), COALESCE(p_payout_method, 'upi'), v_status, p_verification_track, now(), now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    phone = EXCLUDED.phone,
    current_employer = EXCLUDED.current_employer,
    job_title = EXCLUDED.job_title,
    years_of_experience = EXCLUDED.years_of_experience,
    linkedin_url = EXCLUDED.linkedin_url,
    bio = EXCLUDED.bio,
    headline = EXCLUDED.headline,
    domains = EXCLUDED.domains,
    requested_services = EXCLUDED.requested_services,
    work_email = EXCLUDED.work_email,
    work_email_verified = EXCLUDED.work_email_verified,
    work_proof_file_name = COALESCE(EXCLUDED.work_proof_file_name, public.mentor_applications.work_proof_file_name),
    work_proof_file_url = COALESCE(EXCLUDED.work_proof_file_url, public.mentor_applications.work_proof_file_url),
    id_document_type = EXCLUDED.id_document_type,
    id_document_masked = EXCLUDED.id_document_masked,
    weekly_availability_hours = EXCLUDED.weekly_availability_hours,
    payout_method = EXCLUDED.payout_method,
    status = CASE WHEN public.mentor_applications.status = 'approved'::public.verification_status THEN 'approved'::public.verification_status ELSE EXCLUDED.status END,
    employment_type = EXCLUDED.employment_type,
    submitted_at = COALESCE(public.mentor_applications.submitted_at, now()),
    updated_at = now()
  RETURNING id INTO v_app_id;

  INSERT INTO public.mentor_profiles (
    id, current_employer, job_title, years_of_experience, verification_status,
    approved_services, bio, headline, domains, linkedin_url, work_email, work_email_verified,
    verified_company, verified_domain, verification_method, employment_type,
    payout_method, upi_id, bank_account_number, bank_ifsc, onboarding_step, updated_at
  ) VALUES (
    p_user_id, p_current_employer, p_job_title, p_years_of_experience, v_status,
    COALESCE(v_existing_approved, ARRAY[]::public.service_code[]),
    v_combined_bio, p_headline, COALESCE(p_selected_domains, '{}'::TEXT[]), p_linkedin_url,
    NULLIF(lower(trim(COALESCE(p_work_email, ''))), ''), v_real_work_verified,
    CASE WHEN v_status = 'approved'::public.verification_status THEN p_current_employer ELSE NULL END,
    v_verified_domain,
    CASE WHEN p_verification_track = 'employed' THEN 'work_email_otp' ELSE 'document_upload' END,
    p_verification_track, COALESCE(p_payout_method, 'upi'), p_upi_id, p_account_number, p_ifsc_code, 10, now()
  )
  ON CONFLICT (id) DO UPDATE SET
    current_employer = EXCLUDED.current_employer,
    job_title = EXCLUDED.job_title,
    years_of_experience = EXCLUDED.years_of_experience,
    verification_status = CASE WHEN public.mentor_profiles.verification_status = 'approved'::public.verification_status THEN 'approved'::public.verification_status ELSE EXCLUDED.verification_status END,
    bio = EXCLUDED.bio,
    headline = EXCLUDED.headline,
    domains = EXCLUDED.domains,
    linkedin_url = EXCLUDED.linkedin_url,
    work_email = EXCLUDED.work_email,
    work_email_verified = EXCLUDED.work_email_verified,
    verified_company = COALESCE(public.mentor_profiles.verified_company, EXCLUDED.verified_company),
    verified_domain = COALESCE(public.mentor_profiles.verified_domain, EXCLUDED.verified_domain),
    verification_method = EXCLUDED.verification_method,
    employment_type = EXCLUDED.employment_type,
    payout_method = EXCLUDED.payout_method,
    upi_id = EXCLUDED.upi_id,
    bank_account_number = EXCLUDED.bank_account_number,
    bank_ifsc = EXCLUDED.bank_ifsc,
    onboarding_step = 10,
    updated_at = now();

  IF array_length(v_service_codes, 1) > 0 THEN
    INSERT INTO public.mentor_service_approvals (
      mentor_id, service_code, status, active_for_bookings, updated_at
    )
    SELECT p_user_id, s, 'pending'::public.verification_status, false, now()
    FROM unnest(v_service_codes) AS s
    ON CONFLICT (mentor_id, service_code) DO NOTHING;
  END IF;

  UPDATE public.profiles
  SET full_name = COALESCE(NULLIF(trim(p_full_name), ''), full_name),
      phone = COALESCE(NULLIF(trim(p_phone), ''), phone),
      role = CASE WHEN role = 'admin'::public.user_role THEN 'admin'::public.user_role ELSE 'mentor'::public.user_role END,
      onboarding_completed = true,
      linkedin_url = COALESCE(p_linkedin_url, linkedin_url),
      updated_at = now()
  WHERE id = p_user_id;

  INSERT INTO public.mentor_verification_events (
    mentor_id, actor_id, actor_role, event_type, new_status, notes
  ) VALUES (
    p_user_id, p_user_id, 'mentor', 'onboarding_submitted', v_status::text,
    CASE WHEN v_status = 'approved'::public.verification_status
      THEN 'Mentor dossier submitted and corporate domain verified. Proceed to service AI qualification.'
      ELSE 'Mentor dossier submitted and queued for Trust Desk document/domain review.'
    END
  );

  RETURN jsonb_build_object(
    'success', true,
    'app_id', 'MTR-APP-' || upper(substr(COALESCE(v_app_id::text, p_user_id::text), 1, 8)),
    'status', v_status,
    'work_email_verified', v_real_work_verified
  );
END;
$$;
