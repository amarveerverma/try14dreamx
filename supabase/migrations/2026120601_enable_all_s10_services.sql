-- Enable all 10 canonical services (S01-S10) for mentor onboarding and service selection
UPDATE public.services
SET
  is_mvp_active = true,
  is_selectable_for_mentors = true,
  updated_at = now()
WHERE code IN ('S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09', 'S10');
