-- =============================================================================
-- Fix two runtime bugs discovered during live E2E onboarding verification:
-- 1. record_service_assessment_result: COALESCE(v_mentor_verified = 'approved', false)
--    so active_for_bookings is never NULL when mentor_profiles row does not exist yet
--    (e.g., passing Step 7 AI Qualification before Step 10 final submission).
-- 2. submit_mentor_onboarding: Replace unassigned RECORD variable v_verified_challenge
--    with typed scalar variables so Documentary Proof track ('alumni') never fails
--    with "record \"v_verified_challenge\" is not assigned yet", and merge any already
--    passed Step 7 AI service approvals into approved_services + activate on approval.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.record_service_assessment_result(
  p_mentor_id uuid,
  p_service_code public.service_code,
  p_status text,
  p_total_score numeric,
  p_challenger_score numeric,
  p_coaching_score numeric,
  p_alignment_score numeric,
  p_critical_gates_passed boolean,
  p_evaluator_feedback jsonb,
  p_question_transcripts jsonb,
  p_follow_up_prompts jsonb,
  p_evaluation_source text DEFAULT 'gemini'::text,
  p_per_question_evals jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_prev_attempt INTEGER := 0;
  v_assessment_id UUID;
  v_next_retake TIMESTAMPTZ := NULL;
  v_mentor_verified public.verification_status := NULL;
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
    v_active_now := COALESCE(v_mentor_verified = 'approved'::public.verification_status, false);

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
    VALUES (p_mentor_id, p_service_code, p_mentor_id, 'system_ai', 'in_review', 'Routed to Trust Desk human review (70-84%).', jsonb_build_object('score', p_total_score, 'assessment_id', v_assessment_id));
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
$function$;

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
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_status public.verification_status;
  v_service_codes public.service_code[];
  v_app_id uuid;
  v_combined_bio text;
  v_existing_approved public.service_code[];
  v_verified_domain text := NULL;
  v_domain_recognized boolean := false;
  v_real_work_verified boolean := false;
  v_final_mentor_status public.verification_status;
BEGIN
  IF auth.uid() IS NOT NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') != 'service_role' AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Unauthorized: user mismatch.';
  END IF;

  IF COALESCE(p_years_of_experience, 0) < 5 THEN
    RAISE EXCEPTION 'Minimum 5 years of professional experience required.';
  END IF;

  IF p_verification_track = 'employed' AND p_work_email IS NOT NULL AND trim(p_work_email) != '' THEN
    SELECT domain, COALESCE(is_domain_recognized, false)
    INTO v_verified_domain, v_domain_recognized
    FROM public.work_email_otp_challenges
    WHERE user_id = p_user_id
      AND work_email = lower(trim(p_work_email))
      AND verified_at IS NOT NULL
    ORDER BY verified_at DESC
    LIMIT 1;

    IF FOUND THEN
      v_real_work_verified := true;
    END IF;
  END IF;

  IF p_verification_track = 'employed' AND v_real_work_verified AND v_domain_recognized THEN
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

  SELECT COALESCE(array_agg(DISTINCT code), ARRAY[]::public.service_code[])
  INTO v_existing_approved
  FROM (
    SELECT unnest(COALESCE(mp.approved_services, ARRAY[]::public.service_code[])) AS code
    FROM public.mentor_profiles mp
    WHERE mp.id = p_user_id
    UNION
    SELECT msa.service_code AS code
    FROM public.mentor_service_approvals msa
    WHERE msa.mentor_id = p_user_id
      AND msa.status = 'approved'::public.verification_status
  ) merged;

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
    approved_services = COALESCE(v_existing_approved, public.mentor_profiles.approved_services, ARRAY[]::public.service_code[]),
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
    updated_at = now()
  RETURNING verification_status INTO v_final_mentor_status;

  IF array_length(v_service_codes, 1) > 0 THEN
    INSERT INTO public.mentor_service_approvals (
      mentor_id, service_code, status, active_for_bookings, updated_at
    )
    SELECT p_user_id, s, 'pending'::public.verification_status, false, now()
    FROM unnest(v_service_codes) AS s
    ON CONFLICT (mentor_id, service_code) DO NOTHING;
  END IF;

  IF v_final_mentor_status = 'approved'::public.verification_status THEN
    UPDATE public.mentor_service_approvals
    SET active_for_bookings = true,
        updated_at = now()
    WHERE mentor_id = p_user_id
      AND status = 'approved'::public.verification_status
      AND active_for_bookings = false;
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
$function$;
