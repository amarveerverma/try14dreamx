-- =============================================================================
-- DreamX Mentor Operating System — Migration 02: AI Qualification, Advancement & RPCs
-- =============================================================================

-- 1. Service-Specific AI Assessment Blueprints & Questions
CREATE TABLE IF NOT EXISTS public.assessment_blueprints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_code public.service_code NOT NULL REFERENCES public.services(code) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT true,
  passing_score INTEGER NOT NULL DEFAULT 85 CHECK (passing_score BETWEEN 1 AND 100),
  review_min_score INTEGER NOT NULL DEFAULT 70 CHECK (review_min_score BETWEEN 0 AND 100),
  retake_cooldown_days INTEGER NOT NULL DEFAULT 7,
  evaluator_weights JSONB NOT NULL DEFAULT '{"challenger":0.40,"coaching":0.35,"alignment":0.25}'::JSONB,
  system_prompt_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (service_code, version)
);

ALTER TABLE public.assessment_blueprints ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'assessment_blueprints' AND policyname = 'Authenticated view active assessment blueprints') THEN
    CREATE POLICY "Authenticated view active assessment blueprints" ON public.assessment_blueprints
      FOR SELECT TO authenticated USING (is_active = true OR public.is_admin_user());
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'assessment_blueprints' AND policyname = 'Admins manage assessment blueprints') THEN
    CREATE POLICY "Admins manage assessment blueprints" ON public.assessment_blueprints
      FOR ALL TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

INSERT INTO public.assessment_blueprints (service_code, version, is_active, passing_score, review_min_score, retake_cooldown_days, system_prompt_summary) VALUES
  ('S01', 1, true, 85, 70, 7, 'Resume Review qualification: quantified impact transformation (XYZ/STAR), honest gap framing, signal-to-noise pruning.'),
  ('S02', 1, true, 85, 70, 7, 'ATS Optimization qualification: layout parser failures (tables/columns/icons), JD keyword gaps without stuffing, ATS readiness rubric.'),
  ('S03', 1, true, 85, 70, 7, 'LinkedIn Review qualification: recruiter boolean SEO, executive About hook, proof-of-work portfolio curation.'),
  ('S04', 1, true, 85, 70, 7, 'Portfolio & GitHub qualification: architecture modularity audit, real engineering signal vs tutorials.'),
  ('S05', 1, true, 85, 70, 7, 'Behavioral Mock qualification: STAR extraction when candidate hides accountability, toxic conflict reframing, calm pacing feedback.'),
  ('S06', 1, true, 85, 70, 7, 'Technical Mock qualification: live coding hint calibration, system design failure-mode probing, timeboxed L4/L5/L6 scorecard precision.'),
  ('S07', 1, true, 85, 70, 7, 'Hiring Manager Mock qualification: strategic business intuition, cross-team alignment, bar-raiser calibration.'),
  ('S08', 1, true, 85, 70, 7, 'Salary Negotiation qualification: counter-offer leverage, equity/ESOP normalization, ethical script coaching.'),
  ('S09', 1, true, 85, 70, 7, 'Career Roadmap qualification: service-to-product milestone planning, verifiable proof-of-work sequencing, realistic role transition gates.'),
  ('S10', 1, true, 85, 70, 7, 'Promotion Strategy qualification: promo packet evidence auditing, scope gap identification, skip-level alignment.')
ON CONFLICT (service_code, version) DO UPDATE SET
  is_active = EXCLUDED.is_active,
  system_prompt_summary = EXCLUDED.system_prompt_summary,
  updated_at = timezone('utc'::text, now());

CREATE TABLE IF NOT EXISTS public.assessment_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blueprint_id UUID NOT NULL REFERENCES public.assessment_blueprints(id) ON DELETE CASCADE,
  service_code public.service_code NOT NULL REFERENCES public.services(code) ON DELETE CASCADE,
  question_order INTEGER NOT NULL,
  question_key TEXT NOT NULL,
  scenario_title TEXT NOT NULL,
  candidate_context TEXT NOT NULL,
  challenge_prompt TEXT NOT NULL,
  expected_key_elements TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  rubric_dimensions JSONB NOT NULL DEFAULT '{}'::JSONB,
  critical_gate_rule TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (blueprint_id, question_key)
);

CREATE INDEX IF NOT EXISTS idx_assessment_questions_service ON public.assessment_questions (service_code, question_order);

ALTER TABLE public.assessment_questions ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'assessment_questions' AND policyname = 'Authenticated read assessment questions') THEN
    CREATE POLICY "Authenticated read assessment questions" ON public.assessment_questions
      FOR SELECT TO authenticated USING (is_active = true OR public.is_admin_user());
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'assessment_questions' AND policyname = 'Admins manage assessment questions') THEN
    CREATE POLICY "Admins manage assessment questions" ON public.assessment_questions
      FOR ALL TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

-- 2. Mentor Service Assessments, Per-Question Evaluations, Appeals & Approval Events
CREATE TABLE IF NOT EXISTS public.mentor_service_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  service_code public.service_code NOT NULL REFERENCES public.services(code) ON DELETE CASCADE,
  blueprint_version INTEGER NOT NULL DEFAULT 1,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'passed', 'review_required', 'failed', 'retake_allowed', 'appealed')),
  total_score NUMERIC(5,2),
  challenger_score NUMERIC(4,2),
  coaching_score NUMERIC(4,2),
  alignment_score NUMERIC(4,2),
  critical_gates_passed BOOLEAN NOT NULL DEFAULT false,
  evaluator_feedback JSONB NOT NULL DEFAULT '{}'::JSONB,
  question_transcripts JSONB NOT NULL DEFAULT '[]'::JSONB,
  follow_up_prompts JSONB NOT NULL DEFAULT '[]'::JSONB,
  evaluation_source TEXT NOT NULL DEFAULT 'gemini',
  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  completed_at TIMESTAMPTZ,
  next_eligible_retake_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewer_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_msa_mentor_service ON public.mentor_service_assessments (mentor_id, service_code, attempt_number DESC);
CREATE INDEX IF NOT EXISTS idx_msa_review_queue ON public.mentor_service_assessments (status, created_at DESC);

ALTER TABLE public.mentor_service_assessments ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_service_assessments' AND policyname = 'Mentors view own assessments') THEN
    CREATE POLICY "Mentors view own assessments" ON public.mentor_service_assessments
      FOR SELECT TO authenticated
      USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;
-- Write mutations happen via verified server routes / SECURITY DEFINER RPCs (or admin)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_service_assessments' AND policyname = 'Admins update assessments') THEN
    CREATE POLICY "Admins update assessments" ON public.mentor_service_assessments
      FOR ALL TO authenticated
      USING (public.is_admin_user())
      WITH CHECK (public.is_admin_user());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.assessment_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.mentor_service_assessments(id) ON DELETE CASCADE,
  question_key TEXT NOT NULL,
  question_order INTEGER NOT NULL,
  challenger_score NUMERIC(4,2) NOT NULL,
  coaching_score NUMERIC(4,2) NOT NULL,
  alignment_score NUMERIC(4,2) NOT NULL,
  competency_scores JSONB NOT NULL DEFAULT '{}'::JSONB,
  critical_gate_passed BOOLEAN NOT NULL DEFAULT true,
  follow_up_question TEXT,
  raw_model_json JSONB NOT NULL DEFAULT '{}'::JSONB,
  model_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_assessment_evals_assessment ON public.assessment_evaluations (assessment_id, question_order);

ALTER TABLE public.assessment_evaluations ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'assessment_evaluations' AND policyname = 'View own assessment evaluations') THEN
    CREATE POLICY "View own assessment evaluations" ON public.assessment_evaluations
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.mentor_service_assessments msa
          WHERE msa.id = assessment_id AND (msa.mentor_id = (SELECT auth.uid()) OR public.is_admin_user())
        )
      );
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'assessment_evaluations' AND policyname = 'Admins manage assessment evaluations') THEN
    CREATE POLICY "Admins manage assessment evaluations" ON public.assessment_evaluations
      FOR ALL TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.assessment_appeals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.mentor_service_assessments(id) ON DELETE CASCADE,
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  service_code public.service_code NOT NULL,
  reason TEXT NOT NULL,
  supporting_notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'rejected')),
  reviewer_id UUID REFERENCES public.profiles(id),
  reviewer_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_assessment_appeals_mentor ON public.assessment_appeals (mentor_id, created_at DESC);

ALTER TABLE public.assessment_appeals ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'assessment_appeals' AND policyname = 'Mentors view own appeals') THEN
    CREATE POLICY "Mentors view own appeals" ON public.assessment_appeals
      FOR SELECT TO authenticated USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'assessment_appeals' AND policyname = 'Mentors create own appeals') THEN
    CREATE POLICY "Mentors create own appeals" ON public.assessment_appeals
      FOR INSERT TO authenticated
      WITH CHECK ((SELECT auth.uid()) = mentor_id AND status = 'pending');
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'assessment_appeals' AND policyname = 'Admins review appeals') THEN
    CREATE POLICY "Admins review appeals" ON public.assessment_appeals
      FOR UPDATE TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.service_approval_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  service_code public.service_code NOT NULL,
  actor_id UUID REFERENCES public.profiles(id),
  actor_role TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_service_approval_events_mentor ON public.service_approval_events (mentor_id, service_code, created_at DESC);

ALTER TABLE public.service_approval_events ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'service_approval_events' AND policyname = 'View own service approval events') THEN
    CREATE POLICY "View own service approval events" ON public.service_approval_events
      FOR SELECT TO authenticated USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'service_approval_events' AND policyname = 'Admins insert service approval events') THEN
    CREATE POLICY "Admins insert service approval events" ON public.service_approval_events
      FOR INSERT TO authenticated WITH CHECK (public.is_admin_user());
  END IF;
END $$;

-- 3. Calendar Availability Exceptions (Blocked Days & Single-Day Overrides)
CREATE TABLE IF NOT EXISTS public.mentor_availability_exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  exception_date DATE NOT NULL,
  exception_type TEXT NOT NULL CHECK (exception_type IN ('blocked', 'override')),
  start_time TIME,
  end_time TIME,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_mentor_avail_exceptions_lookup
  ON public.mentor_availability_exceptions (mentor_id, exception_date);

ALTER TABLE public.mentor_availability_exceptions ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_availability_exceptions' AND policyname = 'Public view active mentor exceptions') THEN
    CREATE POLICY "Public view active mentor exceptions" ON public.mentor_availability_exceptions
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
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_availability_exceptions' AND policyname = 'Mentors manage own availability exceptions') THEN
    CREATE POLICY "Mentors manage own availability exceptions" ON public.mentor_availability_exceptions
      FOR ALL TO authenticated
      USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user())
      WITH CHECK ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;

-- 4. Mentor Advancement Program Tables
CREATE TABLE IF NOT EXISTS public.advancement_rules (
  id TEXT PRIMARY KEY DEFAULT 'default',
  required_completed_sessions INTEGER NOT NULL DEFAULT 25,
  required_min_avg_rating NUMERIC(3,2) NOT NULL DEFAULT 4.50,
  required_min_reviews INTEGER NOT NULL DEFAULT 10,
  required_min_on_time_sla NUMERIC(5,2) NOT NULL DEFAULT 95.00,
  required_max_no_show NUMERIC(5,2) NOT NULL DEFAULT 5.00,
  min_price_paise BIGINT NOT NULL DEFAULT 29900,
  max_price_paise BIGINT NOT NULL DEFAULT 999900,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.advancement_rules ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'advancement_rules' AND policyname = 'Public read advancement rules') THEN
    CREATE POLICY "Public read advancement rules" ON public.advancement_rules
      FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'advancement_rules' AND policyname = 'Admins manage advancement rules') THEN
    CREATE POLICY "Admins manage advancement rules" ON public.advancement_rules
      FOR ALL TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

INSERT INTO public.advancement_rules (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.mentor_advancement_progress (
  mentor_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  completed_sessions_count INTEGER NOT NULL DEFAULT 0,
  average_rating NUMERIC(3,2) NOT NULL DEFAULT 0.00,
  review_count INTEGER NOT NULL DEFAULT 0,
  on_time_sla_rate NUMERIC(5,2) NOT NULL DEFAULT 100.00,
  no_show_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  eligible BOOLEAN NOT NULL DEFAULT false,
  last_evaluated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.mentor_advancement_progress ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_advancement_progress' AND policyname = 'Mentors view own advancement progress') THEN
    CREATE POLICY "Mentors view own advancement progress" ON public.mentor_advancement_progress
      FOR SELECT TO authenticated USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.mentor_advancement_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  completed_sessions_count INTEGER NOT NULL DEFAULT 0,
  average_rating NUMERIC(3,2) NOT NULL DEFAULT 0.00,
  eligible_reviews_count INTEGER NOT NULL DEFAULT 0,
  report_delivery_rate NUMERIC(5,2) NOT NULL DEFAULT 100.00,
  requested_pricing JSONB NOT NULL DEFAULT '{}'::JSONB,
  proposed_custom_services JSONB NOT NULL DEFAULT '[]'::JSONB,
  justification_notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'partially_approved', 'rejected')),
  approved_pricing JSONB NOT NULL DEFAULT '{}'::JSONB,
  approved_services JSONB NOT NULL DEFAULT '[]'::JSONB,
  admin_notes TEXT,
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_adv_apps_mentor ON public.mentor_advancement_applications (mentor_id, created_at DESC);

ALTER TABLE public.mentor_advancement_applications ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_advancement_applications' AND policyname = 'Mentors view own advancement applications') THEN
    CREATE POLICY "Mentors view own advancement applications" ON public.mentor_advancement_applications
      FOR SELECT TO authenticated USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_advancement_applications' AND policyname = 'Admins manage advancement applications') THEN
    CREATE POLICY "Admins manage advancement applications" ON public.mentor_advancement_applications
      FOR ALL TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.mentor_pricing_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.mentor_advancement_applications(id) ON DELETE CASCADE,
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  service_code public.service_code NOT NULL,
  requested_price_paise BIGINT NOT NULL,
  approved_price_paise BIGINT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  justification TEXT,
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_pricing_requests_app ON public.mentor_pricing_requests (application_id);
CREATE INDEX IF NOT EXISTS idx_pricing_requests_mentor ON public.mentor_pricing_requests (mentor_id, service_code);

ALTER TABLE public.mentor_pricing_requests ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_pricing_requests' AND policyname = 'View own or admin pricing requests') THEN
    CREATE POLICY "View own or admin pricing requests" ON public.mentor_pricing_requests
      FOR SELECT TO authenticated USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_pricing_requests' AND policyname = 'Admins manage pricing requests') THEN
    CREATE POLICY "Admins manage pricing requests" ON public.mentor_pricing_requests
      FOR ALL TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.mentor_custom_service_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.mentor_advancement_applications(id) ON DELETE CASCADE,
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 15 AND 180),
  proposed_price_paise BIGINT NOT NULL,
  deliverable_spec TEXT NOT NULL,
  rubric_outline JSONB NOT NULL DEFAULT '[]'::JSONB,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  approved_price_paise BIGINT,
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_custom_proposals_app ON public.mentor_custom_service_proposals (application_id);
CREATE INDEX IF NOT EXISTS idx_custom_proposals_mentor ON public.mentor_custom_service_proposals (mentor_id);

ALTER TABLE public.mentor_custom_service_proposals ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_custom_service_proposals' AND policyname = 'View own or admin custom service proposals') THEN
    CREATE POLICY "View own or admin custom service proposals" ON public.mentor_custom_service_proposals
      FOR SELECT TO authenticated USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_custom_service_proposals' AND policyname = 'Admins manage custom proposals') THEN
    CREATE POLICY "Admins manage custom proposals" ON public.mentor_custom_service_proposals
      FOR ALL TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.mentor_custom_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  proposal_id UUID REFERENCES public.mentor_custom_service_proposals(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  price_paise BIGINT NOT NULL,
  deliverable_spec TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  approved_by UUID REFERENCES public.profiles(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_mentor_custom_services_mentor ON public.mentor_custom_services (mentor_id, is_active);

ALTER TABLE public.mentor_custom_services ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_custom_services' AND policyname = 'Public view active custom mentor services') THEN
    CREATE POLICY "Public view active custom mentor services" ON public.mentor_custom_services
      FOR SELECT TO anon, authenticated
      USING (
        (is_active = true AND EXISTS (
          SELECT 1 FROM public.mentor_profiles mp
          WHERE mp.id = mentor_id AND mp.verification_status = 'approved'::public.verification_status AND mp.account_status = 'active'
        ))
        OR (SELECT auth.uid()) = mentor_id
        OR public.is_admin_user()
      );
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_custom_services' AND policyname = 'Admins manage custom mentor services') THEN
    CREATE POLICY "Admins manage custom mentor services" ON public.mentor_custom_services
      FOR ALL TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.mentor_custom_pricing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  service_code public.service_code NOT NULL REFERENCES public.services(code) ON DELETE CASCADE,
  custom_price_paise BIGINT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  approved_by UUID REFERENCES public.profiles(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (mentor_id, service_code)
);

ALTER TABLE public.mentor_custom_pricing ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_custom_pricing' AND policyname = 'Public read active mentor custom pricing') THEN
    CREATE POLICY "Public read active mentor custom pricing" ON public.mentor_custom_pricing
      FOR SELECT TO anon, authenticated USING (is_active = true OR (SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mentor_custom_pricing' AND policyname = 'Admins manage mentor custom pricing') THEN
    CREATE POLICY "Admins manage mentor custom pricing" ON public.mentor_custom_pricing
      FOR ALL TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.advancement_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  application_id UUID REFERENCES public.mentor_advancement_applications(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id),
  actor_role TEXT NOT NULL,
  event_type TEXT NOT NULL,
  notes TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_advancement_events_mentor ON public.advancement_events (mentor_id, created_at DESC);

ALTER TABLE public.advancement_events ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'advancement_events' AND policyname = 'View own or admin advancement events') THEN
    CREATE POLICY "View own or admin advancement events" ON public.advancement_events
      FOR SELECT TO authenticated USING ((SELECT auth.uid()) = mentor_id OR public.is_admin_user());
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'advancement_events' AND policyname = 'Admins insert advancement events') THEN
    CREATE POLICY "Admins insert advancement events" ON public.advancement_events
      FOR INSERT TO authenticated WITH CHECK (public.is_admin_user());
  END IF;
END $$;

-- 5. Clean Up Duplicate Webhook Function Overload & Enforce 80/20 Protection Everywhere

CREATE OR REPLACE FUNCTION public.accept_smart_match_offer(
  p_request_id uuid,
  p_mentor_id uuid,
  p_session_start timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_session_end timestamp with time zone DEFAULT NULL::timestamp with time zone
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
  v_service_list_paise BIGINT;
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
  WHERE mentor_id = p_mentor_id AND service_code = v_req.service_code;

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

  SELECT list_paise, duration_minutes INTO v_service_list_paise, v_duration
  FROM public.services WHERE code = v_req.service_code;

  v_duration := COALESCE(v_duration, 45);
  v_start := COALESCE(p_session_start, timezone('utc'::text, now()) + INTERVAL '1 day');
  v_end := COALESCE(p_session_end, v_start + make_interval(mins => v_duration));

  IF v_service_list_paise IS NULL OR v_service_list_paise <= 0 THEN
    v_service_list_paise := v_req.amount_paise;
  END IF;

  -- Non-dilution: Mentor receives 80% of authoritative list price regardless of candidate discount
  v_mentor_net_paise := ROUND(v_service_list_paise * 0.80);
  v_platform_fee_paise := GREATEST(0, v_service_list_paise - v_mentor_net_paise);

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
    p_mentor_id, v_booking_id, v_service_list_paise, v_platform_fee_paise, 0, v_mentor_net_paise, 'in_escrow'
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

  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, reason_code, metadata)
  VALUES (
    p_mentor_id, 'SMART_MATCH_ACCEPTED', 'smart_match_request', p_request_id::text, 'OFFER_WON',
    jsonb_build_object('booking_id', v_booking_id, 'booking_ref', v_booking_ref, 'mentor_id', p_mentor_id, 'mentor_net_paise', v_mentor_net_paise)
  );

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', v_booking_id,
    'booking_ref', v_booking_ref,
    'mentor_id', p_mentor_id,
    'gross_list_paise', v_service_list_paise,
    'mentor_payout_paise', v_mentor_net_paise,
    'status', 'matched'
  );
END;
$$;

-- Upgrade calculate_service_checkout_price with backward-compatible optional p_mentor_id for Level-2 custom pricing
CREATE OR REPLACE FUNCTION public.calculate_mentor_service_checkout_price(
  p_student_id uuid,
  p_service_code public.service_code DEFAULT NULL::public.service_code,
  p_is_bundle boolean DEFAULT false,
  p_bundle_service_codes public.service_code[] DEFAULT NULL::public.service_code[],
  p_mentor_id uuid DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sub RECORD;
  v_original_paise BIGINT := 0;
  v_membership_discount_pct NUMERIC(5, 4) := 0.0;
  v_bundle_discount_pct NUMERIC(5, 4) := 0.0;
  v_applied_discount_pct NUMERIC(5, 4) := 0.0;
  v_applied_discount_type TEXT := 'none';
  v_discount_paise BIGINT := 0;
  v_final_amount_paise BIGINT := 0;
  v_mentor_payout_paise BIGINT := 0;
  v_platform_fee_paise BIGINT := 0;
  v_service_record RECORD;
  v_custom_price_paise BIGINT := NULL;
  v_code public.service_code;
BEGIN
  SELECT * INTO v_sub
  FROM public.user_subscriptions
  WHERE user_id = p_student_id AND status = 'active' AND current_period_end > timezone('utc'::text, now())
  ORDER BY created_at DESC LIMIT 1;

  IF v_sub.id IS NOT NULL THEN
    IF v_sub.plan::text = 'elite' THEN v_membership_discount_pct := 0.1000;
    ELSIF v_sub.plan::text = 'pro' THEN v_membership_discount_pct := 0.0500;
    END IF;
  END IF;

  IF p_is_bundle THEN
    IF p_bundle_service_codes IS NULL OR array_length(p_bundle_service_codes, 1) != 3 THEN
      RAISE EXCEPTION 'A custom bundle must contain exactly 3 eligible services.';
    END IF;
    FOREACH v_code IN ARRAY p_bundle_service_codes LOOP
      SELECT list_paise INTO v_service_record FROM public.services WHERE code = v_code;
      IF v_service_record IS NULL THEN RAISE EXCEPTION 'Invalid service code in bundle: %', v_code; END IF;
      v_original_paise := v_original_paise + v_service_record.list_paise;
    END LOOP;
    v_bundle_discount_pct := 0.0500;
  ELSE
    IF p_service_code IS NULL THEN RAISE EXCEPTION 'p_service_code is required for single service checkout.'; END IF;
    SELECT list_paise INTO v_service_record FROM public.services WHERE code = p_service_code;
    IF v_service_record IS NULL THEN RAISE EXCEPTION 'Service not found for code: %', p_service_code; END IF;

    IF p_mentor_id IS NOT NULL THEN
      SELECT custom_price_paise INTO v_custom_price_paise
      FROM public.mentor_custom_pricing mcp
      JOIN public.mentor_profiles mp ON mp.id = mcp.mentor_id
      WHERE mcp.mentor_id = p_mentor_id
        AND mcp.service_code = p_service_code
        AND mcp.is_active = true
        AND mp.advancement_status IN ('approved', 'partially_approved')
        AND mp.account_status = 'active';
    END IF;

    v_original_paise := COALESCE(v_custom_price_paise, v_service_record.list_paise);
  END IF;

  IF v_bundle_discount_pct > v_membership_discount_pct THEN
    v_applied_discount_pct := v_bundle_discount_pct;
    v_applied_discount_type := 'bundle';
  ELSIF v_membership_discount_pct > v_bundle_discount_pct THEN
    v_applied_discount_pct := v_membership_discount_pct;
    v_applied_discount_type := 'membership_' || COALESCE(v_sub.plan::TEXT, 'none');
  ELSIF v_membership_discount_pct > 0.0 THEN
    v_applied_discount_pct := v_membership_discount_pct;
    v_applied_discount_type := 'membership_pro';
  END IF;

  v_discount_paise := ROUND(v_original_paise * v_applied_discount_pct);
  v_final_amount_paise := v_original_paise - v_discount_paise;
  v_mentor_payout_paise := ROUND(v_original_paise * 0.80);
  v_platform_fee_paise := v_final_amount_paise - v_mentor_payout_paise;

  RETURN jsonb_build_object(
    'student_id', p_student_id,
    'is_bundle', p_is_bundle,
    'membership_plan', COALESCE(v_sub.plan::TEXT, 'free'),
    'custom_pricing_applied', v_custom_price_paise IS NOT NULL,
    'original_amount_paise', v_original_paise,
    'discount_percentage', ROUND(v_applied_discount_pct * 100, 1),
    'discount_type', v_applied_discount_type,
    'discount_paise', v_discount_paise,
    'final_amount_paise', v_final_amount_paise,
    'mentor_payout_paise', v_mentor_payout_paise,
    'platform_fee_paise', v_platform_fee_paise,
    'dreamx_discount_subsidy_paise', v_discount_paise
  );
END;
$$;

-- Upgrade claim_booking_slot to also check active standing, booking toggles & date exceptions
CREATE OR REPLACE FUNCTION public.claim_booking_slot(
  p_student_id uuid,
  p_mentor_id uuid,
  p_service_code public.service_code,
  p_slot_id uuid,
  p_session_start timestamp with time zone,
  p_session_end timestamp with time zone,
  p_amount_paise bigint,
  p_pre_session_notes text DEFAULT NULL::text,
  p_resume_url text DEFAULT NULL::text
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
BEGIN
  SELECT verification_status, account_status, is_accepting_direct_bookings INTO v_mentor
  FROM public.mentor_profiles WHERE id = p_mentor_id;

  IF v_mentor IS NULL OR v_mentor.verification_status != 'approved' OR v_mentor.account_status != 'active' OR NOT v_mentor.is_accepting_direct_bookings THEN
    RAISE EXCEPTION 'Booking Prohibited: Mentor is not currently active and accredited.';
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
    p_amount_paise, 'held', 'unpaid', v_hold_expiry, p_pre_session_notes, p_resume_url
  ) RETURNING id INTO v_new_booking_id;

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', v_new_booking_id,
    'booking_ref', v_booking_ref,
    'status', 'held',
    'hold_expires_at', v_hold_expiry,
    'amount_paise', p_amount_paise
  );
END;
$$;

-- 6. Server-Enforced Qualification & Admin RPCs (Works both via service_role or authenticated session)
CREATE OR REPLACE FUNCTION public.record_service_assessment_result(
  p_mentor_id UUID,
  p_service_code public.service_code,
  p_status TEXT,
  p_total_score NUMERIC,
  p_challenger_score NUMERIC,
  p_coaching_score NUMERIC,
  p_alignment_score NUMERIC,
  p_critical_gates_passed BOOLEAN,
  p_evaluator_feedback JSONB,
  p_question_transcripts JSONB,
  p_follow_up_prompts JSONB,
  p_evaluation_source TEXT DEFAULT 'gemini',
  p_per_question_evals JSONB DEFAULT '[]'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_prev_attempt INTEGER := 0;
  v_assessment_id UUID;
  v_next_retake TIMESTAMPTZ := NULL;
  v_mentor_verified public.verification_status;
  v_active_now BOOLEAN := false;
  v_item JSONB;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_mentor_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch.';
  END IF;

  SELECT COALESCE(MAX(attempt_number), 0) INTO v_prev_attempt
  FROM public.mentor_service_assessments
  WHERE mentor_id = p_mentor_id AND service_code = p_service_code;

  IF p_status = 'failed' THEN
    v_next_retake := timezone('utc'::text, now()) + INTERVAL '7 days';
  END IF;

  INSERT INTO public.mentor_service_assessments (
    mentor_id, service_code, blueprint_version, attempt_number, status,
    total_score, challenger_score, coaching_score, alignment_score,
    critical_gates_passed, evaluator_feedback, question_transcripts,
    follow_up_prompts, evaluation_source, completed_at, next_eligible_retake_at
  ) VALUES (
    p_mentor_id, p_service_code, 1, v_prev_attempt + 1, p_status,
    p_total_score, p_challenger_score, p_coaching_score, p_alignment_score,
    p_critical_gates_passed, COALESCE(p_evaluator_feedback, '{}'::JSONB), COALESCE(p_question_transcripts, '[]'::JSONB),
    COALESCE(p_follow_up_prompts, '[]'::JSONB), COALESCE(p_evaluation_source, 'gemini'),
    timezone('utc'::text, now()), v_next_retake
  ) RETURNING id INTO v_assessment_id;

  IF jsonb_typeof(p_per_question_evals) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_per_question_evals) LOOP
      INSERT INTO public.assessment_evaluations (
        assessment_id, question_key, question_order, challenger_score, coaching_score,
        alignment_score, competency_scores, critical_gate_passed, follow_up_question, raw_model_json, model_name
      ) VALUES (
        v_assessment_id,
        COALESCE(v_item->>'questionKey', 'q1'),
        COALESCE((v_item->>'questionOrder')::INTEGER, 1),
        COALESCE((v_item->>'challengerScore')::NUMERIC, 0),
        COALESCE((v_item->>'coachingScore')::NUMERIC, 0),
        COALESCE((v_item->>'alignmentScore')::NUMERIC, 0),
        COALESCE(v_item->'competencyScores', '{}'::JSONB),
        COALESCE((v_item->>'criticalGatePassed')::BOOLEAN, true),
        v_item->>'followUpQuestion',
        COALESCE(v_item->'rawModelJson', '{}'::JSONB),
        v_item->>'modelName'
      );
    END LOOP;
  END IF;

  PERFORM set_config('app.trusted_rpc', 'true', true);

  SELECT verification_status INTO v_mentor_verified FROM public.mentor_profiles WHERE id = p_mentor_id;

  IF p_status = 'passed' THEN
    v_active_now := (v_mentor_verified = 'approved'::public.verification_status);

    INSERT INTO public.mentor_service_approvals (
      mentor_id, service_code, status, active_for_bookings, assessment_id, approved_at, reviewed_at, updated_at
    ) VALUES (
      p_mentor_id, p_service_code, 'approved'::public.verification_status, v_active_now, v_assessment_id, timezone('utc'::text, now()), timezone('utc'::text, now()), timezone('utc'::text, now())
    )
    ON CONFLICT (mentor_id, service_code) DO UPDATE SET
      status = 'approved'::public.verification_status,
      active_for_bookings = CASE WHEN v_active_now THEN true ELSE public.mentor_service_approvals.active_for_bookings END,
      assessment_id = v_assessment_id,
      approved_at = timezone('utc'::text, now()),
      reviewed_at = timezone('utc'::text, now()),
      updated_at = timezone('utc'::text, now());

    UPDATE public.mentor_profiles
    SET approved_services = ARRAY(
      SELECT DISTINCT unnest(COALESCE(approved_services, ARRAY[]::public.service_code[]) || ARRAY[p_service_code]::public.service_code[])
    ),
    updated_at = timezone('utc'::text, now())
    WHERE id = p_mentor_id;

    INSERT INTO public.service_approval_events (mentor_id, service_code, actor_id, actor_role, new_status, reason, metadata)
    VALUES (p_mentor_id, p_service_code, p_mentor_id, 'system_ai', 'approved', 'Auto-approved via AI Service Qualification (>= 85%).', jsonb_build_object('score', p_total_score, 'assessment_id', v_assessment_id));
  ELSIF p_status = 'review_required' THEN
    INSERT INTO public.mentor_service_approvals (
      mentor_id, service_code, status, active_for_bookings, assessment_id, updated_at
    ) VALUES (
      p_mentor_id, p_service_code, 'in_review'::public.verification_status, false, v_assessment_id, timezone('utc'::text, now())
    )
    ON CONFLICT (mentor_id, service_code) DO UPDATE SET
      status = CASE WHEN public.mentor_service_approvals.status = 'approved'::public.verification_status THEN 'approved'::public.verification_status ELSE 'in_review'::public.verification_status END,
      assessment_id = v_assessment_id,
      updated_at = timezone('utc'::text, now());

    INSERT INTO public.service_approval_events (mentor_id, service_code, actor_id, actor_role, new_status, reason, metadata)
    VALUES (p_mentor_id, p_service_code, p_mentor_id, 'system_ai', 'in_review', 'Routed to Trust Desk human review (70–84%).', jsonb_build_object('score', p_total_score, 'assessment_id', v_assessment_id));
  ELSE
    INSERT INTO public.mentor_service_approvals (
      mentor_id, service_code, status, active_for_bookings, assessment_id, updated_at
    ) VALUES (
      p_mentor_id, p_service_code, 'rejected'::public.verification_status, false, v_assessment_id, timezone('utc'::text, now())
    )
    ON CONFLICT (mentor_id, service_code) DO UPDATE SET
      status = CASE WHEN public.mentor_service_approvals.status = 'approved'::public.verification_status THEN 'approved'::public.verification_status ELSE 'rejected'::public.verification_status END,
      assessment_id = v_assessment_id,
      updated_at = timezone('utc'::text, now());

    INSERT INTO public.service_approval_events (mentor_id, service_code, actor_id, actor_role, new_status, reason, metadata)
    VALUES (p_mentor_id, p_service_code, p_mentor_id, 'system_ai', 'rejected', 'Score below qualification threshold (< 70%) or critical gate failed.', jsonb_build_object('score', p_total_score, 'assessment_id', v_assessment_id));
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'assessment_id', v_assessment_id,
    'attempt_number', v_prev_attempt + 1,
    'next_eligible_retake_at', v_next_retake,
    'active_for_bookings', v_active_now
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_service_assessment_result(UUID, public.service_code, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, BOOLEAN, JSONB, JSONB, JSONB, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_service_assessment_result(UUID, public.service_code, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, BOOLEAN, JSONB, JSONB, JSONB, TEXT, JSONB) TO authenticated, service_role;

-- 7. Atomic Advancement Submission & Admin Review RPCs
CREATE OR REPLACE FUNCTION public.submit_mentor_advancement_application(
  p_mentor_id UUID,
  p_requested_pricing JSONB DEFAULT '{}'::JSONB,
  p_proposed_custom_services JSONB DEFAULT '[]'::JSONB,
  p_justification_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rules RECORD;
  v_mentor RECORD;
  v_completed_count INTEGER := 0;
  v_reviews_count INTEGER := 0;
  v_avg_rating NUMERIC := 0;
  v_late_reports INTEGER := 0;
  v_total_reports INTEGER := 0;
  v_sla_rate NUMERIC := 100.0;
  v_no_show_rate NUMERIC := 0.0;
  v_open_serious_complaints INTEGER := 0;
  v_app_id UUID;
  v_code_key TEXT;
  v_val BIGINT;
  v_prop JSONB;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_mentor_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch.';
  END IF;

  SELECT * INTO v_rules FROM public.advancement_rules WHERE id = 'default';
  SELECT * INTO v_mentor FROM public.mentor_profiles WHERE id = p_mentor_id;

  IF v_mentor IS NULL OR v_mentor.verification_status != 'approved'::public.verification_status THEN
    RAISE EXCEPTION 'Mentor account must be accredited before applying for advancement.';
  END IF;

  IF v_mentor.account_status != 'active' THEN
    RAISE EXCEPTION 'Account standing must be active (good standing) to apply for advancement.';
  END IF;

  SELECT COUNT(*) INTO v_completed_count FROM public.bookings WHERE mentor_id = p_mentor_id AND status = 'completed';
  SELECT COUNT(*), COALESCE(AVG(rating), 0) INTO v_reviews_count, v_avg_rating FROM public.session_feedback WHERE mentor_id = p_mentor_id;

  SELECT COUNT(*), COUNT(*) FILTER (WHERE is_late = true)
  INTO v_total_reports, v_late_reports
  FROM public.session_reports WHERE mentor_id = p_mentor_id AND is_latest = true;

  IF v_total_reports > 0 THEN
    v_sla_rate := ROUND(((v_total_reports - v_late_reports)::NUMERIC / v_total_reports::NUMERIC) * 100, 2);
  END IF;

  IF v_completed_count > 0 THEN
    v_no_show_rate := ROUND((COALESCE(v_mentor.no_show_count, 0)::NUMERIC / v_completed_count::NUMERIC) * 100, 2);
  END IF;

  SELECT COUNT(*) INTO v_open_serious_complaints
  FROM public.disputes d
  JOIN public.bookings b ON b.id = d.booking_id
  WHERE b.mentor_id = p_mentor_id AND d.status IN ('opened', 'under_review', 'evidence_pending');

  INSERT INTO public.mentor_advancement_progress (
    mentor_id, completed_sessions_count, average_rating, review_count, on_time_sla_rate, no_show_rate, eligible, last_evaluated_at
  ) VALUES (
    p_mentor_id, v_completed_count, ROUND(v_avg_rating, 2), v_reviews_count, v_sla_rate, v_no_show_rate,
    (
      v_completed_count >= v_rules.required_completed_sessions
      AND v_reviews_count >= v_rules.required_min_reviews
      AND v_avg_rating >= v_rules.required_min_avg_rating
      AND v_sla_rate >= v_rules.required_min_on_time_sla
      AND v_no_show_rate <= v_rules.required_max_no_show
      AND v_open_serious_complaints = 0
    ),
    timezone('utc'::text, now())
  )
  ON CONFLICT (mentor_id) DO UPDATE SET
    completed_sessions_count = EXCLUDED.completed_sessions_count,
    average_rating = EXCLUDED.average_rating,
    review_count = EXCLUDED.review_count,
    on_time_sla_rate = EXCLUDED.on_time_sla_rate,
    no_show_rate = EXCLUDED.no_show_rate,
    eligible = EXCLUDED.eligible,
    last_evaluated_at = timezone('utc'::text, now());

  IF v_completed_count < v_rules.required_completed_sessions THEN
    RAISE EXCEPTION 'Eligibility unmet: % of % completed sessions reached.', v_completed_count, v_rules.required_completed_sessions;
  END IF;
  IF v_reviews_count < v_rules.required_min_reviews OR v_avg_rating < v_rules.required_min_avg_rating THEN
    RAISE EXCEPTION 'Eligibility unmet: requires >= % average rating across >= % reviews.', v_rules.required_min_avg_rating, v_rules.required_min_reviews;
  END IF;
  IF v_sla_rate < v_rules.required_min_on_time_sla THEN
    RAISE EXCEPTION 'Eligibility unmet: 48h report SLA rate (% %%) below required % %%.', v_sla_rate, v_rules.required_min_on_time_sla;
  END IF;
  IF v_no_show_rate > v_rules.required_max_no_show OR v_open_serious_complaints > 0 THEN
    RAISE EXCEPTION 'Eligibility unmet: unresolved complaints or excessive no-show rate detected.';
  END IF;

  INSERT INTO public.mentor_advancement_applications (
    mentor_id, completed_sessions_count, average_rating, eligible_reviews_count,
    report_delivery_rate, requested_pricing, proposed_custom_services, justification_notes, status
  ) VALUES (
    p_mentor_id, v_completed_count, ROUND(v_avg_rating, 2), v_reviews_count,
    v_sla_rate, COALESCE(p_requested_pricing, '{}'::JSONB), COALESCE(p_proposed_custom_services, '[]'::JSONB),
    p_justification_notes, 'pending'
  ) RETURNING id INTO v_app_id;

  -- Create normalized pricing request rows with price bounds check
  FOR v_code_key, v_val IN SELECT key, value::TEXT::BIGINT FROM jsonb_each(COALESCE(p_requested_pricing, '{}'::JSONB)) LOOP
    IF v_val < v_rules.min_price_paise OR v_val > v_rules.max_price_paise THEN
      RAISE EXCEPTION 'Requested price for % (% paise) is outside allowed platform bounds (%–% paise).', v_code_key, v_val, v_rules.min_price_paise, v_rules.max_price_paise;
    END IF;
    INSERT INTO public.mentor_pricing_requests (application_id, mentor_id, service_code, requested_price_paise, justification, status)
    VALUES (v_app_id, p_mentor_id, v_code_key::public.service_code, v_val, p_justification_notes, 'pending');
  END LOOP;

  -- Create normalized custom service proposal rows
  IF jsonb_typeof(COALESCE(p_proposed_custom_services, '[]'::JSONB)) = 'array' THEN
    FOR v_prop IN SELECT * FROM jsonb_array_elements(COALESCE(p_proposed_custom_services, '[]'::JSONB)) LOOP
      v_val := COALESCE((v_prop->>'proposedPricePaise')::BIGINT, (v_prop->>'pricePaise')::BIGINT, 149900);
      IF v_val < v_rules.min_price_paise OR v_val > v_rules.max_price_paise THEN
        RAISE EXCEPTION 'Proposed custom service price (% paise) outside platform bounds.', v_val;
      END IF;
      INSERT INTO public.mentor_custom_service_proposals (
        application_id, mentor_id, title, category, duration_minutes, proposed_price_paise, deliverable_spec, status
      ) VALUES (
        v_app_id,
        p_mentor_id,
        COALESCE(v_prop->>'title', 'Custom Mentorship Session'),
        COALESCE(v_prop->>'category', 'Career Strategy'),
        COALESCE((v_prop->>'durationMinutes')::INTEGER, 60),
        v_val,
        COALESCE(v_prop->>'deliverableSpec', v_prop->>'deliverable', 'Structured actionable session deliverable'),
        'pending'
      );
    END LOOP;
  END IF;

  PERFORM set_config('app.trusted_rpc', 'true', true);
  UPDATE public.mentor_profiles
  SET advancement_status = 'applied', updated_at = timezone('utc'::text, now())
  WHERE id = p_mentor_id;

  INSERT INTO public.advancement_events (mentor_id, application_id, actor_id, actor_role, event_type, notes)
  VALUES (p_mentor_id, v_app_id, p_mentor_id, 'mentor', 'application_submitted', 'Mentor submitted advancement application.');

  RETURN jsonb_build_object('success', true, 'application_id', v_app_id, 'status', 'pending');
END;
$$;

REVOKE ALL ON FUNCTION public.submit_mentor_advancement_application(UUID, JSONB, JSONB, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_mentor_advancement_application(UUID, JSONB, JSONB, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_review_mentor_verification(
  p_mentor_id UUID,
  p_action TEXT, -- 'approve', 'reject', 'request_more_info', 'restrict', 'suspend', 'reinstate'
  p_reviewer_notes TEXT DEFAULT NULL,
  p_internal_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_prev_status TEXT;
  v_new_ver_status public.verification_status;
  v_new_acc_status TEXT;
BEGIN
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'Forbidden: Admin access required.';
  END IF;

  SELECT verification_status::TEXT INTO v_prev_status FROM public.mentor_profiles WHERE id = p_mentor_id;
  PERFORM set_config('app.trusted_rpc', 'true', true);

  IF p_action = 'approve' THEN
    v_new_ver_status := 'approved'::public.verification_status;
    UPDATE public.mentor_applications
    SET status = v_new_ver_status, reviewer_notes = p_reviewer_notes, internal_notes = COALESCE(p_internal_notes, internal_notes),
        rejection_reason = NULL, reviewed_by = v_actor, reviewed_at = now(), updated_at = now()
    WHERE user_id = p_mentor_id;

    UPDATE public.mentor_profiles
    SET verification_status = v_new_ver_status,
        verified_company = COALESCE(verified_company, current_employer),
        account_status = 'active',
        updated_at = now()
    WHERE id = p_mentor_id;

    UPDATE public.mentor_verification_documents
    SET status = 'verified', reviewer_id = v_actor, reviewer_notes = p_reviewer_notes, reviewed_at = now(), updated_at = now()
    WHERE mentor_id = p_mentor_id AND status IN ('uploaded', 'under_review');

    -- Activate already AI-passed services when pedigree is now approved
    UPDATE public.mentor_service_approvals
    SET active_for_bookings = true, updated_at = now()
    WHERE mentor_id = p_mentor_id AND status = 'approved'::public.verification_status;

  ELSIF p_action = 'reject' THEN
    v_new_ver_status := 'rejected'::public.verification_status;
    UPDATE public.mentor_applications
    SET status = v_new_ver_status, rejection_reason = COALESCE(p_reviewer_notes, 'Verification criteria not satisfied'),
        reviewer_notes = p_reviewer_notes, internal_notes = COALESCE(p_internal_notes, internal_notes),
        reviewed_by = v_actor, reviewed_at = now(), updated_at = now()
    WHERE user_id = p_mentor_id;

    UPDATE public.mentor_profiles
    SET verification_status = v_new_ver_status, updated_at = now()
    WHERE id = p_mentor_id;

    UPDATE public.mentor_service_approvals
    SET active_for_bookings = false, updated_at = now()
    WHERE mentor_id = p_mentor_id;

  ELSIF p_action = 'request_more_info' THEN
    v_new_ver_status := 'in_review'::public.verification_status;
    UPDATE public.mentor_applications
    SET status = v_new_ver_status, more_info_requested_message = p_reviewer_notes,
        reviewer_notes = p_reviewer_notes, internal_notes = COALESCE(p_internal_notes, internal_notes),
        reviewed_by = v_actor, reviewed_at = now(), updated_at = now()
    WHERE user_id = p_mentor_id;

    UPDATE public.mentor_profiles SET verification_status = v_new_ver_status, updated_at = now() WHERE id = p_mentor_id;

  ELSIF p_action IN ('restrict', 'suspend', 'reinstate') THEN
    v_new_acc_status := CASE p_action WHEN 'restrict' THEN 'restricted' WHEN 'suspend' THEN 'suspended' ELSE 'active' END;
    UPDATE public.profiles SET account_status = v_new_acc_status, status_reason = p_reviewer_notes, updated_at = now() WHERE id = p_mentor_id;
    UPDATE public.mentor_profiles SET account_status = v_new_acc_status, updated_at = now() WHERE id = p_mentor_id;

    IF v_new_acc_status != 'active' THEN
      UPDATE public.mentor_service_approvals SET active_for_bookings = false, updated_at = now() WHERE mentor_id = p_mentor_id;
    ELSE
      UPDATE public.mentor_service_approvals SET active_for_bookings = true, updated_at = now()
      WHERE mentor_id = p_mentor_id AND status = 'approved'::public.verification_status
        AND EXISTS (SELECT 1 FROM public.mentor_profiles mp WHERE mp.id = p_mentor_id AND mp.verification_status = 'approved'::public.verification_status);
    END IF;

    INSERT INTO public.mentor_account_actions (mentor_id, actor_id, action_type, previous_status, new_status, reason)
    VALUES (p_mentor_id, v_actor, p_action, v_prev_status, v_new_acc_status, COALESCE(p_reviewer_notes, 'Admin moderation update'));
  ELSE
    RAISE EXCEPTION 'Invalid verification action: %', p_action;
  END IF;

  INSERT INTO public.mentor_verification_events (mentor_id, actor_id, actor_role, event_type, previous_status, new_status, notes, is_internal)
  VALUES (p_mentor_id, v_actor, 'admin', 'admin_' || p_action, v_prev_status, COALESCE(v_new_ver_status::TEXT, v_new_acc_status), p_reviewer_notes, false);

  IF p_internal_notes IS NOT NULL AND trim(p_internal_notes) != '' THEN
    INSERT INTO public.mentor_verification_events (mentor_id, actor_id, actor_role, event_type, previous_status, new_status, notes, is_internal)
    VALUES (p_mentor_id, v_actor, 'admin', 'internal_reviewer_note', v_prev_status, COALESCE(v_new_ver_status::TEXT, v_new_acc_status), p_internal_notes, true);
  END IF;

  RETURN jsonb_build_object('success', true, 'mentor_id', p_mentor_id, 'action', p_action);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_mentor_verification(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_review_mentor_verification(UUID, TEXT, TEXT, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_review_service_qualification(
  p_mentor_id UUID,
  p_service_code public.service_code,
  p_decision TEXT, -- 'approve', 'reject', 'allow_retake', 'suspend_service', 'unsuspend_service'
  p_reviewer_notes TEXT DEFAULT NULL,
  p_assessment_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_mentor_verified public.verification_status;
  v_mentor_standing TEXT;
  v_active BOOLEAN := false;
BEGIN
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'Forbidden: Admin access required.';
  END IF;

  SELECT verification_status, account_status INTO v_mentor_verified, v_mentor_standing
  FROM public.mentor_profiles WHERE id = p_mentor_id;

  PERFORM set_config('app.trusted_rpc', 'true', true);

  IF p_decision IN ('approve', 'unsuspend_service') THEN
    v_active := (v_mentor_verified = 'approved'::public.verification_status AND COALESCE(v_mentor_standing, 'active') = 'active');
    INSERT INTO public.mentor_service_approvals (
      mentor_id, service_code, status, active_for_bookings, approved_by, approved_at, reviewed_at, reviewer_notes, updated_at
    ) VALUES (
      p_mentor_id, p_service_code, 'approved'::public.verification_status, v_active, v_actor, now(), now(), p_reviewer_notes, now()
    )
    ON CONFLICT (mentor_id, service_code) DO UPDATE SET
      status = 'approved'::public.verification_status,
      active_for_bookings = v_active,
      approved_by = v_actor,
      approved_at = now(),
      reviewed_at = now(),
      reviewer_notes = p_reviewer_notes,
      rejection_reason = NULL,
      updated_at = now();

    UPDATE public.mentor_profiles
    SET approved_services = ARRAY(
      SELECT DISTINCT unnest(COALESCE(approved_services, ARRAY[]::public.service_code[]) || ARRAY[p_service_code]::public.service_code[])
    ),
    updated_at = now()
    WHERE id = p_mentor_id;

    IF p_assessment_id IS NOT NULL THEN
      UPDATE public.mentor_service_assessments
      SET status = 'passed', reviewed_by = v_actor, reviewer_notes = p_reviewer_notes, reviewed_at = now(), updated_at = now()
      WHERE id = p_assessment_id;
    END IF;
  ELSIF p_decision IN ('reject', 'suspend_service') THEN
    UPDATE public.mentor_service_approvals
    SET status = 'rejected'::public.verification_status, active_for_bookings = false,
        rejection_reason = p_reviewer_notes, reviewer_notes = p_reviewer_notes, reviewed_at = now(), updated_at = now()
    WHERE mentor_id = p_mentor_id AND service_code = p_service_code;

    UPDATE public.mentor_profiles
    SET approved_services = array_remove(COALESCE(approved_services, ARRAY[]::public.service_code[]), p_service_code),
        updated_at = now()
    WHERE id = p_mentor_id;

    IF p_assessment_id IS NOT NULL THEN
      UPDATE public.mentor_service_assessments
      SET status = 'failed', reviewed_by = v_actor, reviewer_notes = p_reviewer_notes, reviewed_at = now(), updated_at = now()
      WHERE id = p_assessment_id;
    END IF;
  ELSIF p_decision = 'allow_retake' THEN
    IF p_assessment_id IS NOT NULL THEN
      UPDATE public.mentor_service_assessments
      SET status = 'retake_allowed', next_eligible_retake_at = now(), reviewed_by = v_actor, reviewer_notes = p_reviewer_notes, reviewed_at = now(), updated_at = now()
      WHERE id = p_assessment_id;
    END IF;
  ELSE
    RAISE EXCEPTION 'Invalid service review decision: %', p_decision;
  END IF;

  INSERT INTO public.service_approval_events (mentor_id, service_code, actor_id, actor_role, new_status, reason, metadata)
  VALUES (p_mentor_id, p_service_code, v_actor, 'admin', p_decision, p_reviewer_notes, jsonb_build_object('assessment_id', p_assessment_id));

  RETURN jsonb_build_object('success', true, 'mentor_id', p_mentor_id, 'service_code', p_service_code, 'decision', p_decision, 'active_for_bookings', v_active);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_service_qualification(UUID, public.service_code, TEXT, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_review_service_qualification(UUID, public.service_code, TEXT, TEXT, UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_review_advancement_application(
  p_application_id UUID,
  p_pricing_decisions JSONB DEFAULT '[]'::JSONB, -- [{ "requestId": uuid, "serviceCode": "S06", "decision": "approved"|"rejected", "approvedPricePaise": bigint, "notes": text }]
  p_proposal_decisions JSONB DEFAULT '[]'::JSONB, -- [{ "proposalId": uuid, "decision": "approved"|"rejected", "approvedPricePaise": bigint, "notes": text }]
  p_admin_notes TEXT DEFAULT NULL,
  p_overall_status TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_app RECORD;
  v_rules RECORD;
  v_item JSONB;
  v_req RECORD;
  v_prop RECORD;
  v_approved_pricing JSONB := '{}'::JSONB;
  v_approved_services JSONB := '[]'::JSONB;
  v_approved_count INTEGER := 0;
  v_rejected_count INTEGER := 0;
  v_final_status TEXT;
  v_price BIGINT;
  v_slug TEXT;
BEGIN
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'Forbidden: Admin access required.';
  END IF;

  SELECT * INTO v_app FROM public.mentor_advancement_applications WHERE id = p_application_id FOR UPDATE;
  IF v_app IS NULL THEN
    RAISE EXCEPTION 'Advancement application not found.';
  END IF;

  SELECT * INTO v_rules FROM public.advancement_rules WHERE id = 'default';
  PERFORM set_config('app.trusted_rpc', 'true', true);

  -- Process individual pricing decisions (Partial Approval supported!)
  IF jsonb_typeof(p_pricing_decisions) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_pricing_decisions) LOOP
      IF (v_item->>'requestId') IS NOT NULL THEN
        SELECT * INTO v_req FROM public.mentor_pricing_requests WHERE id = (v_item->>'requestId')::UUID AND application_id = p_application_id;
      ELSE
        SELECT * INTO v_req FROM public.mentor_pricing_requests WHERE application_id = p_application_id AND service_code = (v_item->>'serviceCode')::public.service_code LIMIT 1;
      END IF;

      IF v_req IS NOT NULL THEN
        IF (v_item->>'decision') = 'approved' THEN
          v_price := COALESCE((v_item->>'approvedPricePaise')::BIGINT, v_req.requested_price_paise);
          IF v_price < v_rules.min_price_paise OR v_price > v_rules.max_price_paise THEN
            RAISE EXCEPTION 'Approved price % outside bounds.', v_price;
          END IF;

          UPDATE public.mentor_pricing_requests
          SET status = 'approved', approved_price_paise = v_price, reviewer_notes = v_item->>'notes', reviewed_by = v_actor, reviewed_at = now(), updated_at = now()
          WHERE id = v_req.id;

          INSERT INTO public.mentor_custom_pricing (mentor_id, service_code, custom_price_paise, is_active, approved_by, approved_at, updated_at)
          VALUES (v_app.mentor_id, v_req.service_code, v_price, true, v_actor, now(), now())
          ON CONFLICT (mentor_id, service_code) DO UPDATE SET
            custom_price_paise = EXCLUDED.custom_price_paise, is_active = true, approved_by = v_actor, approved_at = now(), updated_at = now();

          v_approved_pricing := v_approved_pricing || jsonb_build_object(v_req.service_code::TEXT, v_price);
          v_approved_count := v_approved_count + 1;
        ELSE
          UPDATE public.mentor_pricing_requests
          SET status = 'rejected', reviewer_notes = v_item->>'notes', reviewed_by = v_actor, reviewed_at = now(), updated_at = now()
          WHERE id = v_req.id;
          v_rejected_count := v_rejected_count + 1;
        END IF;
      END IF;
    END LOOP;
  END IF;

  -- Process individual custom service proposals (Partial Approval supported!)
  IF jsonb_typeof(p_proposal_decisions) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_proposal_decisions) LOOP
      SELECT * INTO v_prop FROM public.mentor_custom_service_proposals WHERE id = (v_item->>'proposalId')::UUID AND application_id = p_application_id;
      IF v_prop IS NOT NULL THEN
        IF (v_item->>'decision') = 'approved' THEN
          v_price := COALESCE((v_item->>'approvedPricePaise')::BIGINT, v_prop.proposed_price_paise);
          IF v_price < v_rules.min_price_paise OR v_price > v_rules.max_price_paise THEN
            RAISE EXCEPTION 'Approved custom service price % outside bounds.', v_price;
          END IF;

          UPDATE public.mentor_custom_service_proposals
          SET status = 'approved', approved_price_paise = v_price, reviewer_notes = v_item->>'notes', reviewed_by = v_actor, reviewed_at = now(), updated_at = now()
          WHERE id = v_prop.id;

          v_slug := 'custom-' || regexp_replace(lower(v_prop.title), '[^a-z0-9]+', '-', 'g') || '-' || substr(v_prop.id::TEXT, 1, 6);
          INSERT INTO public.mentor_custom_services (
            mentor_id, proposal_id, title, slug, category, duration_minutes, price_paise, deliverable_spec, is_active, approved_by, approved_at
          ) VALUES (
            v_app.mentor_id, v_prop.id, v_prop.title, v_slug, v_prop.category, v_prop.duration_minutes, v_price, v_prop.deliverable_spec, true, v_actor, now()
          )
          ON CONFLICT (slug) DO UPDATE SET
            price_paise = EXCLUDED.price_paise, is_active = true, updated_at = now();

          v_approved_services := v_approved_services || jsonb_build_array(jsonb_build_object('proposalId', v_prop.id, 'title', v_prop.title, 'pricePaise', v_price));
          v_approved_count := v_approved_count + 1;
        ELSE
          UPDATE public.mentor_custom_service_proposals
          SET status = 'rejected', reviewer_notes = v_item->>'notes', reviewed_by = v_actor, reviewed_at = now(), updated_at = now()
          WHERE id = v_prop.id;
          v_rejected_count := v_rejected_count + 1;
        END IF;
      END IF;
    END LOOP;
  END IF;

  IF p_overall_status IS NOT NULL AND p_overall_status IN ('approved', 'partially_approved', 'rejected', 'under_review') THEN
    v_final_status := p_overall_status;
  ELSIF v_approved_count > 0 AND v_rejected_count > 0 THEN
    v_final_status := 'partially_approved';
  ELSIF v_approved_count > 0 THEN
    v_final_status := 'approved';
  ELSE
    v_final_status := 'rejected';
  END IF;

  UPDATE public.mentor_advancement_applications
  SET status = v_final_status,
      approved_pricing = CASE WHEN v_approved_pricing != '{}'::JSONB THEN v_approved_pricing ELSE approved_pricing END,
      approved_services = CASE WHEN jsonb_array_length(v_approved_services) > 0 THEN v_approved_services ELSE approved_services END,
      admin_notes = COALESCE(p_admin_notes, admin_notes),
      reviewer_notes = COALESCE(p_admin_notes, reviewer_notes),
      reviewed_by = v_actor,
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_application_id;

  UPDATE public.mentor_profiles
  SET advancement_status = v_final_status,
      advancement_unlocked_at = CASE WHEN v_final_status IN ('approved', 'partially_approved') THEN COALESCE(advancement_unlocked_at, now()) ELSE advancement_unlocked_at END,
      updated_at = now()
  WHERE id = v_app.mentor_id;

  INSERT INTO public.advancement_events (mentor_id, application_id, actor_id, actor_role, event_type, notes, metadata)
  VALUES (v_app.mentor_id, p_application_id, v_actor, 'admin', 'application_' || v_final_status, p_admin_notes,
    jsonb_build_object('approved_count', v_approved_count, 'rejected_count', v_rejected_count));

  RETURN jsonb_build_object(
    'success', true,
    'application_id', p_application_id,
    'status', v_final_status,
    'approved_pricing', v_approved_pricing,
    'approved_services', v_approved_services
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_advancement_application(UUID, JSONB, JSONB, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_review_advancement_application(UUID, JSONB, JSONB, TEXT, TEXT) TO authenticated, service_role;
