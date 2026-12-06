-- Allow mentors to toggle active_for_bookings / direct_booking_enabled / smart_match_enabled
-- on their own already-approved mentor_service_approvals rows, while locking approval columns via trigger.

CREATE OR REPLACE FUNCTION public.guard_mentor_service_approval_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF COALESCE(current_setting('app.trusted_rpc', true), '') = 'true'
     OR COALESCE(current_setting('request.jwt.claim.role', true), '') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin', 'service_role')
     OR public.is_admin_user() THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.mentor_id IS DISTINCT FROM OLD.mentor_id
     OR NEW.service_code IS DISTINCT FROM OLD.service_code
     OR NEW.approved_by IS DISTINCT FROM OLD.approved_by
     OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
     OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
     OR NEW.reviewer_notes IS DISTINCT FROM OLD.reviewer_notes
     OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
    RAISE EXCEPTION 'Security Violation: Only admins or server qualification pipelines can alter service approval decisions.';
  END IF;

  IF OLD.status != 'approved'::public.verification_status AND NEW.active_for_bookings = true THEN
    RAISE EXCEPTION 'Service Not Authorized: Service must be approved before activating bookings.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_mentor_service_approval_columns ON public.mentor_service_approvals;
CREATE TRIGGER trg_guard_mentor_service_approval_columns
BEFORE UPDATE ON public.mentor_service_approvals
FOR EACH ROW EXECUTE FUNCTION public.guard_mentor_service_approval_columns();

DROP POLICY IF EXISTS "Mentors can toggle own approved services" ON public.mentor_service_approvals;
CREATE POLICY "Mentors can toggle own approved services"
ON public.mentor_service_approvals
FOR UPDATE
TO authenticated
USING ((SELECT auth.uid()) = mentor_id AND status = 'approved'::public.verification_status)
WITH CHECK ((SELECT auth.uid()) = mentor_id AND status = 'approved'::public.verification_status);

-- Serialize concurrent admin_review_mentor_verification & admin_review_service_qualification
-- against mentor_profiles row lock so concurrent approvals always activate bookings cleanly.
CREATE OR REPLACE FUNCTION public.admin_review_mentor_verification(
  p_mentor_id uuid,
  p_action text,
  p_reviewer_notes text DEFAULT NULL::text,
  p_internal_notes text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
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

  SELECT verification_status::TEXT INTO v_prev_status
  FROM public.mentor_profiles WHERE id = p_mentor_id FOR UPDATE;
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

CREATE OR REPLACE FUNCTION public.admin_review_service_qualification(
  p_mentor_id uuid,
  p_service_code public.service_code,
  p_decision text,
  p_reviewer_notes text DEFAULT NULL::text,
  p_assessment_id uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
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
  FROM public.mentor_profiles WHERE id = p_mentor_id FOR SHARE;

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
