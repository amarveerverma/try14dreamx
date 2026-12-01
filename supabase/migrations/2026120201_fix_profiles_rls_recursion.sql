-- =============================================================================
-- Fix PostgreSQL RLS infinite recursion on public.profiles and dependent tables
-- Uses SECURITY DEFINER helpers so policies never re-enter RLS on public.profiles
-- or public.mentor_profiles during policy evaluation.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.is_mentor_or_admin_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = ANY (ARRAY['mentor'::public.user_role, 'admin'::public.user_role])
  );
$$;

REVOKE ALL ON FUNCTION public.is_mentor_or_admin_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_mentor_or_admin_user() TO authenticated, service_role;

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
  );
$$;

REVOKE ALL ON FUNCTION public.is_approved_mentor_profile(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_approved_mentor_profile(UUID) TO anon, authenticated, service_role;

-- 1. public.profiles (direct recursion & mutual recursion with mentor_profiles)
ALTER POLICY "Admins can view all profiles"
  ON public.profiles
  USING ((SELECT public.is_admin_user()));

ALTER POLICY "Admins can update all profiles"
  ON public.profiles
  USING ((SELECT public.is_admin_user()))
  WITH CHECK ((SELECT public.is_admin_user()));

ALTER POLICY "Public can view approved mentors profile"
  ON public.profiles
  USING ((SELECT public.is_approved_mentor_profile(id)));

-- 2. public.mentor_profiles
ALTER POLICY "Admins can view all mentor details"
  ON public.mentor_profiles
  USING ((SELECT public.is_admin_user()));

ALTER POLICY "Admins can update mentor verification"
  ON public.mentor_profiles
  USING ((SELECT public.is_admin_user()))
  WITH CHECK ((SELECT public.is_admin_user()));

-- 3. public.mentor_applications
ALTER POLICY "Applicants can view own application"
  ON public.mentor_applications
  USING ((((SELECT auth.uid()) = user_id) OR (SELECT public.is_admin_user())));

ALTER POLICY "Applicants can edit pending application"
  ON public.mentor_applications
  USING (((((SELECT auth.uid()) = user_id) AND (status = 'pending'::public.verification_status)) OR (SELECT public.is_admin_user())))
  WITH CHECK (((((SELECT auth.uid()) = user_id) AND (status = 'pending'::public.verification_status)) OR (SELECT public.is_admin_user())));

-- 4. Child & operational public tables that previously queried public.profiles directly
ALTER POLICY "Admins can view audit logs"
  ON public.audit_logs
  USING ((SELECT public.is_admin_user()));

ALTER POLICY "Students view own bookings"
  ON public.bookings
  USING ((((SELECT auth.uid()) = student_id) OR ((SELECT auth.uid()) = mentor_id) OR (SELECT public.is_admin_user())));

ALTER POLICY "Students update own bookings"
  ON public.bookings
  USING ((((SELECT auth.uid()) = student_id) OR ((SELECT auth.uid()) = mentor_id) OR (SELECT public.is_admin_user())))
  WITH CHECK ((((SELECT auth.uid()) = student_id) OR ((SELECT auth.uid()) = mentor_id) OR (SELECT public.is_admin_user())));

ALTER POLICY "Users view own bundle items"
  ON public.bundle_items
  USING ((EXISTS (
    SELECT 1 FROM public.service_bundles sb
    WHERE sb.id = bundle_items.bundle_id
      AND ((sb.student_id = (SELECT auth.uid())) OR (SELECT public.is_admin_user()))
  )));

ALTER POLICY "Users can view own journey events"
  ON public.career_journey_events
  USING ((((SELECT auth.uid()) = user_id) OR (SELECT public.is_admin_user())));

ALTER POLICY "Users and system can insert journey events"
  ON public.career_journey_events
  WITH CHECK ((((SELECT auth.uid()) = user_id) OR (SELECT public.is_mentor_or_admin_user())));

ALTER POLICY "Users view involved disputes"
  ON public.disputes
  USING (((student_id = (SELECT auth.uid())) OR (mentor_id = (SELECT auth.uid())) OR (SELECT public.is_mentor_or_admin_user())));

ALTER POLICY "Mentors manage own slots"
  ON public.mentor_availability_slots
  USING ((((SELECT auth.uid()) = mentor_id) OR (SELECT public.is_admin_user())))
  WITH CHECK (((SELECT auth.uid()) = mentor_id));

ALTER POLICY "Public view active slots of approved mentors"
  ON public.mentor_availability_slots
  USING (((is_active = true) AND (SELECT public.is_approved_mentor_profile(mentor_id))));

ALTER POLICY "Public view active mentor exceptions"
  ON public.mentor_availability_exceptions
  USING (((SELECT public.is_approved_mentor_profile(mentor_id)) OR ((SELECT auth.uid()) = mentor_id) OR (SELECT public.is_admin_user())));

ALTER POLICY "Public view active custom mentor services"
  ON public.mentor_custom_services
  USING ((((is_active = true) AND (SELECT public.is_approved_mentor_profile(mentor_id))) OR ((SELECT auth.uid()) = mentor_id) OR (SELECT public.is_admin_user())));

ALTER POLICY "Public view active mentor education"
  ON public.mentor_education
  USING (((SELECT public.is_approved_mentor_profile(mentor_id)) OR ((SELECT auth.uid()) = mentor_id) OR (SELECT public.is_admin_user())));

ALTER POLICY "Public view active mentor work history"
  ON public.mentor_work_experiences
  USING (((SELECT public.is_approved_mentor_profile(mentor_id)) OR ((SELECT auth.uid()) = mentor_id) OR (SELECT public.is_admin_user())));

ALTER POLICY "Admins manage service approvals"
  ON public.mentor_service_approvals
  USING ((SELECT public.is_admin_user()))
  WITH CHECK ((SELECT public.is_admin_user()));

ALTER POLICY "Anyone can view approved mentor services"
  ON public.mentor_service_approvals
  USING (((status = 'approved'::public.verification_status) OR ((SELECT auth.uid()) = mentor_id) OR (SELECT public.is_admin_user())));

ALTER POLICY "Mentors view own settlements"
  ON public.mentor_settlements
  USING (((mentor_id = (SELECT auth.uid())) OR (SELECT public.is_admin_user())));

ALTER POLICY "Users view own payment transactions"
  ON public.payment_transactions
  USING (((EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = payment_transactions.booking_id
      AND ((b.student_id = (SELECT auth.uid())) OR (b.mentor_id = (SELECT auth.uid())))
  )) OR (SELECT public.is_admin_user())));

ALTER POLICY "Admins manage privacy requests"
  ON public.privacy_purge_requests
  USING ((SELECT public.is_admin_user()))
  WITH CHECK ((SELECT public.is_admin_user()));

ALTER POLICY "Users can create own readiness assessments"
  ON public.readiness_assessments
  WITH CHECK ((((SELECT auth.uid()) = user_id) OR (SELECT public.is_mentor_or_admin_user())));

ALTER POLICY "Users can view own readiness assessments"
  ON public.readiness_assessments
  USING ((((SELECT auth.uid()) = user_id) OR (SELECT public.is_admin_user())));

ALTER POLICY "Users view own refunds"
  ON public.refunds
  USING (((EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = refunds.booking_id
      AND ((b.student_id = (SELECT auth.uid())) OR (b.mentor_id = (SELECT auth.uid())))
  )) OR (SELECT public.is_admin_user())));

ALTER POLICY "Users view own bundles"
  ON public.service_bundles
  USING (((student_id = (SELECT auth.uid())) OR (SELECT public.is_admin_user())));

ALTER POLICY "Only admins can modify services"
  ON public.services
  USING ((SELECT public.is_admin_user()))
  WITH CHECK ((SELECT public.is_admin_user()));

ALTER POLICY "Users view attendance for their sessions"
  ON public.session_attendance
  USING (((user_id = (SELECT auth.uid())) OR (EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = session_attendance.booking_id
      AND ((b.student_id = (SELECT auth.uid())) OR (b.mentor_id = (SELECT auth.uid())))
  )) OR (SELECT public.is_admin_user())));

ALTER POLICY "Students view and insert own feedback"
  ON public.session_feedback
  USING (((student_id = (SELECT auth.uid())) OR (mentor_id = (SELECT auth.uid())) OR (SELECT public.is_admin_user())))
  WITH CHECK ((student_id = (SELECT auth.uid())));

ALTER POLICY "Mentors submit reports for their sessions"
  ON public.session_reports
  WITH CHECK (((mentor_id = (SELECT auth.uid())) OR (SELECT public.is_admin_user())));

ALTER POLICY "Students view only own reports"
  ON public.session_reports
  USING (((student_id = (SELECT auth.uid())) OR (mentor_id = (SELECT auth.uid())) OR (SELECT public.is_admin_user())));

ALTER POLICY "Mentors view own dispatch offers"
  ON public.smart_match_dispatches
  USING (((mentor_id = (SELECT auth.uid())) OR (SELECT public.is_admin_user()) OR (EXISTS (
    SELECT 1 FROM public.smart_match_requests r
    WHERE r.id = smart_match_dispatches.request_id
      AND r.student_id = (SELECT auth.uid())
  ))));

ALTER POLICY "Students view own smart match requests"
  ON public.smart_match_requests
  USING (((student_id = (SELECT auth.uid())) OR (matched_mentor_id = (SELECT auth.uid())) OR (SELECT public.is_admin_user())));

ALTER POLICY "Users view own support tickets"
  ON public.support_tickets
  USING (((user_id = (SELECT auth.uid())) OR (assigned_to = (SELECT auth.uid())) OR (SELECT public.is_admin_user())));

ALTER POLICY "Users view own subscriptions"
  ON public.user_subscriptions
  USING (((user_id = (SELECT auth.uid())) OR (SELECT public.is_admin_user())));
