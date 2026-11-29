-- ====================================================================
-- DreamX Mentor Operating System: AI Qualification, Advancement & Domains
-- Specifications: PRD V3.0 §9.1–§9.4, Complete Mentor Portal Blueprint
-- ====================================================================

-- 1. Assessment Status Type
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'assessment_status') THEN
        CREATE TYPE assessment_status AS ENUM ('in_progress', 'passed', 'review_required', 'failed', 'retake_allowed');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'advancement_status') THEN
        CREATE TYPE advancement_status AS ENUM ('pending', 'under_review', 'approved', 'partially_approved', 'rejected');
    END IF;
END $$;

-- 2. Mentor Service Assessments Table
-- Stores AI Qualification Interview sessions, multi-evaluator scoring & decision records
CREATE TABLE IF NOT EXISTS public.mentor_service_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mentor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    service_code service_code NOT NULL,
    status assessment_status NOT NULL DEFAULT 'in_progress',
    total_score NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (total_score >= 0 AND total_score <= 100),
    challenger_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    coaching_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    alignment_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    critical_gates_passed BOOLEAN NOT NULL DEFAULT false,
    evaluator_feedback JSONB NOT NULL DEFAULT '{}'::jsonb,
    question_transcripts JSONB NOT NULL DEFAULT '[]'::jsonb,
    attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number >= 1),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unique_mentor_service_attempt UNIQUE (mentor_id, service_code, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_mentor_assessments_mentor ON public.mentor_service_assessments (mentor_id);
CREATE INDEX IF NOT EXISTS idx_mentor_assessments_service ON public.mentor_service_assessments (service_code);
CREATE INDEX IF NOT EXISTS idx_mentor_assessments_status ON public.mentor_service_assessments (status);

-- 3. Mentor Advancement Applications Table
-- Tracks the 25-session milestone, custom price unlocking & custom service proposals
CREATE TABLE IF NOT EXISTS public.mentor_advancement_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mentor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    completed_sessions_count INTEGER NOT NULL DEFAULT 0,
    average_rating NUMERIC(3,2) NOT NULL DEFAULT 0.00 CHECK (average_rating >= 0 AND average_rating <= 5.00),
    eligible_reviews_count INTEGER NOT NULL DEFAULT 0,
    report_delivery_rate NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    requested_pricing JSONB NOT NULL DEFAULT '{}'::jsonb,
    proposed_custom_services JSONB NOT NULL DEFAULT '[]'::jsonb,
    status advancement_status NOT NULL DEFAULT 'pending',
    approved_pricing JSONB NOT NULL DEFAULT '{}'::jsonb,
    approved_services JSONB NOT NULL DEFAULT '[]'::jsonb,
    admin_notes TEXT,
    reviewed_by UUID REFERENCES auth.users(id),
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_mentor_advancement_mentor ON public.mentor_advancement_applications (mentor_id);
CREATE INDEX IF NOT EXISTS idx_mentor_advancement_status ON public.mentor_advancement_applications (status);

-- 4. Corporate Domains Registry for Instant Work Email Verification
CREATE TABLE IF NOT EXISTS public.company_domains (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    domain TEXT UNIQUE NOT NULL,
    company_name TEXT NOT NULL,
    confidence_tier TEXT NOT NULL DEFAULT 'tier_1' CHECK (confidence_tier IN ('tier_1', 'tier_2', 'verified_startup')),
    is_auto_approved BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_company_domains_domain ON public.company_domains (domain);

-- Pre-seed Benchmark Corporate Domains
INSERT INTO public.company_domains (domain, company_name, confidence_tier, is_auto_approved) VALUES
    ('google.com', 'Google', 'tier_1', true),
    ('microsoft.com', 'Microsoft', 'tier_1', true),
    ('amazon.com', 'Amazon', 'tier_1', true),
    ('meta.com', 'Meta', 'tier_1', true),
    ('apple.com', 'Apple', 'tier_1', true),
    ('netflix.com', 'Netflix', 'tier_1', true),
    ('uber.com', 'Uber', 'tier_1', true),
    ('swiggy.in', 'Swiggy', 'tier_1', true),
    ('zomato.com', 'Zomato', 'tier_1', true),
    ('flipkart.com', 'Flipkart', 'tier_1', true),
    ('atlassian.com', 'Atlassian', 'tier_1', true),
    ('adobe.com', 'Adobe', 'tier_1', true),
    ('razorpay.com', 'Razorpay', 'tier_1', true),
    ('cred.club', 'CRED', 'tier_1', true),
    ('stripe.com', 'Stripe', 'tier_1', true),
    ('salesforce.com', 'Salesforce', 'tier_1', true),
    ('oracle.com', 'Oracle', 'tier_1', true),
    ('cisco.com', 'Cisco', 'tier_1', true),
    ('walmartlabs.com', 'Walmart Global Tech', 'tier_1', true),
    ('linkedin.com', 'LinkedIn', 'tier_1', true),
    ('intuit.com', 'Intuit', 'tier_1', true),
    ('goldmansachs.com', 'Goldman Sachs', 'tier_1', true)
ON CONFLICT (domain) DO UPDATE SET
    company_name = EXCLUDED.company_name,
    confidence_tier = EXCLUDED.confidence_tier;

-- 5. Enable RLS
ALTER TABLE public.mentor_service_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentor_advancement_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_domains ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies
-- Company domains: readable by all authenticated users
CREATE POLICY "company_domains_select" ON public.company_domains
    FOR SELECT TO authenticated USING (true);

-- Mentor service assessments:
CREATE POLICY "mentor_assessments_select_own" ON public.mentor_service_assessments
    FOR SELECT TO authenticated USING (
        mentor_id = auth.uid() OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

CREATE POLICY "mentor_assessments_insert_own" ON public.mentor_service_assessments
    FOR INSERT TO authenticated WITH CHECK (
        mentor_id = auth.uid()
    );

CREATE POLICY "mentor_assessments_update_own_or_admin" ON public.mentor_service_assessments
    FOR UPDATE TO authenticated USING (
        mentor_id = auth.uid() OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- Mentor advancement applications:
CREATE POLICY "mentor_advancement_select_own" ON public.mentor_advancement_applications
    FOR SELECT TO authenticated USING (
        mentor_id = auth.uid() OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

CREATE POLICY "mentor_advancement_insert_own" ON public.mentor_advancement_applications
    FOR INSERT TO authenticated WITH CHECK (
        mentor_id = auth.uid()
    );

CREATE POLICY "mentor_advancement_update_admin" ON public.mentor_advancement_applications
    FOR UPDATE TO authenticated USING (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- 7. RPC Helper: Auto-Approve Qualified Services Upon Passing Score (>=85)
CREATE OR REPLACE FUNCTION public.record_assessment_outcome(
    p_assessment_id UUID,
    p_status assessment_status,
    p_total_score NUMERIC,
    p_challenger_score NUMERIC,
    p_coaching_score NUMERIC,
    p_alignment_score NUMERIC,
    p_critical_gates_passed BOOLEAN,
    p_evaluator_feedback JSONB,
    p_transcripts JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_mentor_id UUID;
    v_service_code service_code;
    v_res JSONB;
BEGIN
    SELECT mentor_id, service_code INTO v_mentor_id, v_service_code
    FROM public.mentor_service_assessments
    WHERE id = p_assessment_id;

    IF v_mentor_id IS NULL THEN
        RAISE EXCEPTION 'Assessment not found';
    END IF;

    -- Update assessment record
    UPDATE public.mentor_service_assessments
    SET status = p_status,
        total_score = p_total_score,
        challenger_score = p_challenger_score,
        coaching_score = p_coaching_score,
        alignment_score = p_alignment_score,
        critical_gates_passed = p_critical_gates_passed,
        evaluator_feedback = p_evaluator_feedback,
        question_transcripts = p_transcripts,
        completed_at = timezone('utc'::text, now()),
        updated_at = timezone('utc'::text, now())
    WHERE id = p_assessment_id;

    -- If auto-passed (score >= 85 and gates passed), update mentor_service_approvals and mentor_profiles
    IF p_status = 'passed' AND p_total_score >= 85.0 AND p_critical_gates_passed THEN
        INSERT INTO public.mentor_service_approvals (
            mentor_id,
            service_code,
            status,
            active_for_bookings,
            direct_booking_enabled,
            smart_match_enabled,
            reviewed_at,
            reviewer_notes
        )
        VALUES (
            v_mentor_id,
            v_service_code,
            'approved',
            true,
            true,
            true,
            timezone('utc'::text, now()),
            'Auto-approved via DreamX AI Service Qualification Interview (Score: ' || p_total_score || '/100)'
        )
        ON CONFLICT (mentor_id, service_code) DO UPDATE SET
            status = 'approved',
            active_for_bookings = true,
            direct_booking_enabled = true,
            smart_match_enabled = true,
            reviewed_at = timezone('utc'::text, now()),
            reviewer_notes = 'Auto-approved via DreamX AI Service Qualification Interview (Score: ' || p_total_score || '/100)';

        -- Also ensure service code is present in mentor_profiles.approved_services
        UPDATE public.mentor_profiles
        SET approved_services = array_append(
            array_remove(approved_services, v_service_code),
            v_service_code
        )
        WHERE id = v_mentor_id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'assessment_id', p_assessment_id,
        'status', p_status,
        'total_score', p_total_score
    );
END;
$$;
