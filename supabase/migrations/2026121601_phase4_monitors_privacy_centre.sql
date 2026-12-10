-- Phase 4: AI Comm Monitor (#8B), AI Mentor Analyst (#9), and Student DPDP Privacy & Data Control Centre (#12)

-- 1. Admin-only AI Communication Quality & Safety Moderation Alerts (zero auto-enforcement)
CREATE TABLE IF NOT EXISTS public.ai_moderation_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  mentor_id UUID REFERENCES public.mentor_profiles(id) ON DELETE SET NULL,
  student_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  alert_kind TEXT NOT NULL CHECK (
    alert_kind IN ('response_lag', 'unanswered_question', 'tone_issue', 'repeated_confusion', 'off_platform_payment')
  ),
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high')),
  summary TEXT NOT NULL,
  evidence_snippet TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed_dismissed', 'reviewed_actioned')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  human_rationale TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_ai_mod_alerts_status ON public.ai_moderation_alerts(status, created_at DESC);

ALTER TABLE public.ai_moderation_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_moderation_alerts FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.ai_moderation_alerts TO authenticated;

CREATE POLICY "Admins only manage moderation alerts"
  ON public.ai_moderation_alerts FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin_user()))
  WITH CHECK ((SELECT public.is_admin_user()));

-- 2. Admin-only AI Mentor Performance Analyst Insights (human-confirmed)
CREATE TABLE IF NOT EXISTS public.ai_mentor_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES public.mentor_profiles(id) ON DELETE CASCADE,
  generated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  risk_level TEXT NOT NULL DEFAULT 'low' CHECK (risk_level IN ('low', 'medium', 'high')),
  summary TEXT NOT NULL,
  patterns_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  coaching_actions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending_admin_review' CHECK (
    status IN ('pending_admin_review', 'confirmed_coaching', 'dismissed')
  ),
  confirmed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  admin_rationale TEXT,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.ai_mentor_insights ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_mentor_insights FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.ai_mentor_insights TO authenticated;

CREATE POLICY "Admins only manage mentor AI insights"
  ON public.ai_mentor_insights FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin_user()))
  WITH CHECK ((SELECT public.is_admin_user()));

-- 3. Student DPDP Documents, Booking Grants, Access Audit Logs, & Consent Flags
CREATE TABLE IF NOT EXISTS public.student_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL DEFAULT 'resume' CHECK (doc_type IN ('resume', 'redacted_resume', 'portfolio', 'transcript', 'other')),
  title TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  retention_expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc', now()) + INTERVAL '90 days'),
  legal_hold BOOLEAN NOT NULL DEFAULT false,
  legal_hold_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.student_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_documents FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_documents TO authenticated;

CREATE POLICY "Students manage own documents"
  ON public.student_documents FOR ALL
  TO authenticated
  USING (student_id = (SELECT auth.uid()) OR (SELECT public.is_admin_user()))
  WITH CHECK (student_id = (SELECT auth.uid()) OR (SELECT public.is_admin_user()));

CREATE TABLE IF NOT EXISTS public.document_access_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES public.student_documents(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mentor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT unique_booking_doc_grant UNIQUE (booking_id, student_id)
);

ALTER TABLE public.document_access_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.document_access_grants FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.document_access_grants TO authenticated;

CREATE POLICY "Participants view and students manage document grants"
  ON public.document_access_grants FOR SELECT
  TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR mentor_id = (SELECT auth.uid())
    OR (SELECT public.is_admin_user())
  );

CREATE POLICY "Students upsert own document grants"
  ON public.document_access_grants FOR ALL
  TO authenticated
  USING (student_id = (SELECT auth.uid()) OR (SELECT public.is_admin_user()))
  WITH CHECK (student_id = (SELECT auth.uid()) OR (SELECT public.is_admin_user()));

CREATE TABLE IF NOT EXISTS public.document_access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES public.student_documents(id) ON DELETE SET NULL,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  accessor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  accessor_role TEXT NOT NULL,
  access_kind TEXT NOT NULL DEFAULT 'signed_url_view',
  accessed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.document_access_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.document_access_logs FROM anon;
GRANT SELECT, INSERT ON public.document_access_logs TO authenticated;

CREATE POLICY "Students view own document access logs"
  ON public.document_access_logs FOR SELECT
  TO authenticated
  USING (student_id = (SELECT auth.uid()) OR (SELECT public.is_admin_user()));

CREATE POLICY "Authenticated log document views"
  ON public.document_access_logs FOR INSERT
  TO authenticated
  WITH CHECK (accessor_id = (SELECT auth.uid()));

CREATE TABLE IF NOT EXISTS public.user_privacy_consents (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  allow_ai_career_assistant BOOLEAN NOT NULL DEFAULT true,
  allow_ai_comm_safety BOOLEAN NOT NULL DEFAULT true,
  allow_mentor_doc_sharing BOOLEAN NOT NULL DEFAULT true,
  retention_days INTEGER NOT NULL DEFAULT 90 CHECK (retention_days BETWEEN 30 AND 365),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.user_privacy_consents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_privacy_consents FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.user_privacy_consents TO authenticated;

CREATE POLICY "Users manage own DPDP consents"
  ON public.user_privacy_consents FOR ALL
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_admin_user()))
  WITH CHECK (user_id = (SELECT auth.uid()) OR (SELECT public.is_admin_user()));
