-- 1. Allow booking participants & admins to insert own session_attendance rows
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'session_attendance'
      AND policyname = 'Participants record own session attendance'
  ) THEN
    CREATE POLICY "Participants record own session attendance"
    ON public.session_attendance
    FOR INSERT
    TO authenticated
    WITH CHECK (
      user_id = (SELECT auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.id = booking_id
          AND (
            b.student_id = (SELECT auth.uid())
            OR b.mentor_id = (SELECT auth.uid())
            OR public.is_admin_user()
          )
      )
    );
  END IF;
END $$;

-- 2. Accept action_items shaped as { action, timeframe } in addition to { task, due_in }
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
  v_timeframe TEXT;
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
    '0x' || ENCODE(sha256(convert_to(p_booking_id::TEXT || v_new_version::TEXT || timezone('utc'::text, now())::TEXT, 'UTF8')), 'hex')
  );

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

  IF p_action_items IS NOT NULL AND jsonb_typeof(p_action_items) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_action_items) LOOP
      v_task_title := COALESCE(
        NULLIF(trim(v_item->>'task'), ''),
        NULLIF(trim(v_item->>'action'), ''),
        NULLIF(trim(v_item->>'title'), ''),
        NULLIF(trim(v_item #>> '{}'), '')
      );
      v_timeframe := COALESCE(
        NULLIF(trim(v_item->>'due_in'), ''),
        NULLIF(trim(v_item->>'timeframe'), '')
      );
      IF v_task_title IS NOT NULL AND v_task_title != '' AND left(v_task_title, 1) != '{' THEN
        INSERT INTO public.career_journey_tasks (
          user_id, title, description, category, source_type,
          source_booking_id, source_report_id, service_code, status, priority, metadata
        ) VALUES (
          v_booking.student_id,
          v_task_title,
          COALESCE(NULLIF(trim(v_item->>'owner'), ''), 'Mentor recommendation')
            || CASE WHEN v_timeframe IS NOT NULL THEN ' • Target: ' || v_timeframe ELSE '' END,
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

-- 3. Sync mentor_applications status/employer/title/work_email inside update_mentor_profile_dossier
CREATE OR REPLACE FUNCTION public.update_mentor_profile_dossier(
  p_user_id uuid,
  p_full_name text DEFAULT NULL::text,
  p_phone text DEFAULT NULL::text,
  p_headline text DEFAULT NULL::text,
  p_bio text DEFAULT NULL::text,
  p_location text DEFAULT NULL::text,
  p_languages text[] DEFAULT NULL::text[],
  p_linkedin_url text DEFAULT NULL::text,
  p_portfolio_url text DEFAULT NULL::text,
  p_domains text[] DEFAULT NULL::text[],
  p_skills text[] DEFAULT NULL::text[],
  p_specialization text DEFAULT NULL::text,
  p_target_audience text[] DEFAULT NULL::text[],
  p_career_goals text[] DEFAULT NULL::text[],
  p_expertise_summary text DEFAULT NULL::text,
  p_slug text DEFAULT NULL::text,
  p_current_employer text DEFAULT NULL::text,
  p_job_title text DEFAULT NULL::text,
  p_years_of_experience integer DEFAULT NULL::integer,
  p_work_email text DEFAULT NULL::text,
  p_payout_method text DEFAULT NULL::text,
  p_upi_id text DEFAULT NULL::text,
  p_bank_account_number text DEFAULT NULL::text,
  p_bank_ifsc text DEFAULT NULL::text,
  p_notification_preferences jsonb DEFAULT NULL::jsonb,
  p_is_published boolean DEFAULT NULL::boolean,
  p_is_accepting_direct_bookings boolean DEFAULT NULL::boolean,
  p_is_accepting_smart_match boolean DEFAULT NULL::boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_mp RECORD;
  v_claim_changed BOOLEAN := false;
  v_reset_verification BOOLEAN := false;
  v_new_verif public.verification_status;
  v_new_published BOOLEAN;
  v_has_active_service BOOLEAN := false;
  v_has_active_slots BOOLEAN := false;
  v_clean_slug TEXT;
BEGIN
  IF auth.uid() IS NULL OR (auth.uid() != p_user_id AND NOT public.is_admin_user()) THEN
    RAISE EXCEPTION 'Unauthorized: cannot edit another mentor profile.';
  END IF;

  SELECT * INTO v_mp FROM public.mentor_profiles WHERE id = p_user_id FOR UPDATE;
  IF v_mp IS NULL THEN
    RAISE EXCEPTION 'Mentor profile not found. Complete mentor onboarding first.';
  END IF;

  IF p_current_employer IS NOT NULL AND lower(trim(p_current_employer)) IS DISTINCT FROM lower(trim(COALESCE(v_mp.current_employer, ''))) THEN
    v_claim_changed := true;
  END IF;
  IF p_job_title IS NOT NULL AND lower(trim(p_job_title)) IS DISTINCT FROM lower(trim(COALESCE(v_mp.job_title, ''))) THEN
    v_claim_changed := true;
  END IF;
  IF p_work_email IS NOT NULL AND lower(trim(p_work_email)) != '' AND lower(trim(p_work_email)) IS DISTINCT FROM lower(trim(COALESCE(v_mp.work_email, ''))) THEN
    v_claim_changed := true;
  END IF;

  v_new_verif := v_mp.verification_status;
  IF v_claim_changed AND v_mp.verification_status = 'approved'::public.verification_status THEN
    v_new_verif := 'in_review'::public.verification_status;
    v_reset_verification := true;
  END IF;

  v_new_published := COALESCE(p_is_published, v_mp.is_published);
  IF v_reset_verification THEN
    v_new_published := false;
  ELSIF p_is_published = true THEN
    SELECT EXISTS (
      SELECT 1 FROM public.mentor_service_approvals msa
      WHERE msa.mentor_id = p_user_id
        AND msa.status = 'approved'::public.verification_status
        AND msa.active_for_bookings = true
        AND msa.direct_booking_enabled = true
    ) INTO v_has_active_service;

    SELECT EXISTS (
      SELECT 1 FROM public.mentor_availability_slots mas
      WHERE mas.mentor_id = p_user_id AND mas.is_active = true
    ) INTO v_has_active_slots;

    IF v_new_verif != 'approved'::public.verification_status OR v_mp.account_status != 'active' OR NOT v_has_active_service OR NOT v_has_active_slots THEN
      RAISE EXCEPTION 'PUBLICATION_GATE: Approved pedigree, active standing, >=1 active qualified service, and >=1 active availability slot are required before publishing.';
    END IF;
  END IF;

  v_clean_slug := v_mp.slug;
  IF p_slug IS NOT NULL AND trim(p_slug) != '' THEN
    v_clean_slug := trim(both '-' FROM lower(regexp_replace(p_slug, '[^a-zA-Z0-9-]+', '-', 'g')));
  END IF;

  PERFORM set_config('app.trusted_rpc', 'true', true);

  UPDATE public.profiles
  SET full_name = COALESCE(NULLIF(trim(p_full_name), ''), full_name),
      phone = CASE WHEN p_phone IS NOT NULL THEN NULLIF(trim(p_phone), '') ELSE phone END,
      linkedin_url = CASE WHEN p_linkedin_url IS NOT NULL THEN NULLIF(trim(p_linkedin_url), '') ELSE linkedin_url END,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_user_id;

  UPDATE public.mentor_profiles
  SET headline = CASE WHEN p_headline IS NOT NULL THEN trim(p_headline) ELSE headline END,
      bio = CASE WHEN p_bio IS NOT NULL THEN trim(p_bio) ELSE bio END,
      location = CASE WHEN p_location IS NOT NULL THEN NULLIF(trim(p_location), '') ELSE location END,
      languages = COALESCE(p_languages, languages),
      linkedin_url = CASE WHEN p_linkedin_url IS NOT NULL THEN NULLIF(trim(p_linkedin_url), '') ELSE linkedin_url END,
      portfolio_url = CASE WHEN p_portfolio_url IS NOT NULL THEN NULLIF(trim(p_portfolio_url), '') ELSE portfolio_url END,
      domains = COALESCE(p_domains, domains),
      skills = COALESCE(p_skills, skills),
      specialization = CASE WHEN p_specialization IS NOT NULL THEN NULLIF(trim(p_specialization), '') ELSE specialization END,
      target_audience = COALESCE(p_target_audience, target_audience),
      career_goals = COALESCE(p_career_goals, career_goals),
      expertise_summary = CASE WHEN p_expertise_summary IS NOT NULL THEN NULLIF(trim(p_expertise_summary), '') ELSE expertise_summary END,
      slug = COALESCE(NULLIF(v_clean_slug, ''), slug),
      current_employer = COALESCE(NULLIF(trim(p_current_employer), ''), current_employer),
      job_title = COALESCE(NULLIF(trim(p_job_title), ''), job_title),
      years_of_experience = CASE WHEN p_years_of_experience IS NOT NULL AND p_years_of_experience >= 5 THEN p_years_of_experience ELSE years_of_experience END,
      work_email = CASE WHEN p_work_email IS NOT NULL THEN NULLIF(lower(trim(p_work_email)), '') ELSE work_email END,
      work_email_verified = CASE WHEN v_reset_verification AND p_work_email IS NOT NULL AND lower(trim(p_work_email)) IS DISTINCT FROM lower(trim(COALESCE(v_mp.work_email, ''))) THEN false ELSE work_email_verified END,
      verification_status = v_new_verif,
      payout_method = COALESCE(NULLIF(trim(p_payout_method), ''), payout_method),
      upi_id = CASE WHEN p_upi_id IS NOT NULL THEN NULLIF(trim(p_upi_id), '') ELSE upi_id END,
      bank_account_number = CASE WHEN p_bank_account_number IS NOT NULL THEN NULLIF(trim(p_bank_account_number), '') ELSE bank_account_number END,
      bank_ifsc = CASE WHEN p_bank_ifsc IS NOT NULL THEN NULLIF(upper(trim(p_bank_ifsc)), '') ELSE bank_ifsc END,
      notification_preferences = COALESCE(p_notification_preferences, notification_preferences),
      is_published = v_new_published,
      is_accepting_direct_bookings = COALESCE(p_is_accepting_direct_bookings, is_accepting_direct_bookings),
      is_accepting_smart_match = COALESCE(p_is_accepting_smart_match, is_accepting_smart_match),
      updated_at = timezone('utc'::text, now())
  WHERE id = p_user_id
  RETURNING slug INTO v_clean_slug;

  UPDATE public.mentor_applications
  SET full_name = COALESCE(NULLIF(trim(p_full_name), ''), full_name),
      current_employer = COALESCE(NULLIF(trim(p_current_employer), ''), current_employer),
      job_title = COALESCE(NULLIF(trim(p_job_title), ''), job_title),
      years_of_experience = CASE WHEN p_years_of_experience IS NOT NULL AND p_years_of_experience >= 5 THEN p_years_of_experience ELSE years_of_experience END,
      work_email = CASE WHEN p_work_email IS NOT NULL THEN NULLIF(lower(trim(p_work_email)), '') ELSE work_email END,
      work_email_verified = CASE WHEN v_reset_verification AND p_work_email IS NOT NULL AND lower(trim(p_work_email)) IS DISTINCT FROM lower(trim(COALESCE(v_mp.work_email, ''))) THEN false ELSE work_email_verified END,
      status = CASE WHEN v_reset_verification THEN 'in_review'::public.verification_status ELSE status END,
      updated_at = timezone('utc'::text, now())
  WHERE user_id = p_user_id;

  IF v_reset_verification THEN
    INSERT INTO public.mentor_verification_events (
      mentor_id, actor_id, actor_role, event_type, previous_status, new_status, notes
    ) VALUES (
      p_user_id, p_user_id, 'mentor', 'credential_edit_reverification', v_mp.verification_status::text, 'in_review',
      'Employer, title, or work email edited after approval. Re-verification queued before public re-publication.'
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'slug', v_clean_slug,
    'verification_status', v_new_verif,
    'verification_reset_triggered', v_reset_verification,
    'is_published', v_new_published
  );
END;
$$;
