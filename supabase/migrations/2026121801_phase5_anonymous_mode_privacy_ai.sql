-- Phase 5: Anonymous Mock Interview Mode & AI Privacy Guard (#5, #11)

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS is_anonymous_mode BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS candidate_alias TEXT,
  ADD COLUMN IF NOT EXISTS shared_document_ids UUID[] NOT NULL DEFAULT '{}'::UUID[],
  ADD COLUMN IF NOT EXISTS redacted_resume_path TEXT;

CREATE INDEX IF NOT EXISTS idx_bookings_anonymous_mode
  ON public.bookings(is_anonymous_mode)
  WHERE is_anonymous_mode = true;

CREATE TABLE IF NOT EXISTS public.admin_unmask_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 8),
  accessed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_unmask_audit_booking
  ON public.admin_unmask_audit_logs(booking_id, accessed_at DESC);

ALTER TABLE public.admin_unmask_audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'admin_unmask_audit_logs'
      AND policyname = 'Admins view and write unmask audit logs'
  ) THEN
    CREATE POLICY "Admins view and write unmask audit logs"
      ON public.admin_unmask_audit_logs
      FOR ALL
      TO authenticated
      USING (
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
      )
      WITH CHECK (
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
      );
  END IF;
END $$;
