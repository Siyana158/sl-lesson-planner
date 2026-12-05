-- ============================================================================
-- 004_annual_schemes_and_approvals.sql
-- Adds 2027 Annual Schemes (Primary / Secondary / Grade 6 Reform),
-- Plan Modes (Template Rs.500 / Full Rs.1000), English Format,
-- and Admin Download Approval Controls.
-- Run in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Extend lesson_plans with section, plan_mode, lp_format, price_lkr, download_status
ALTER TABLE public.lesson_plans
  ADD COLUMN IF NOT EXISTS section TEXT NOT NULL DEFAULT 'secondary' CHECK (section IN ('secondary', 'primary', 'reform_g6')),
  ADD COLUMN IF NOT EXISTS plan_mode TEXT NOT NULL DEFAULT 'full' CHECK (plan_mode IN ('full', 'template')),
  ADD COLUMN IF NOT EXISTS lp_format TEXT NOT NULL DEFAULT 'general' CHECK (lp_format IN ('general', 'english', 'primary')),
  ADD COLUMN IF NOT EXISTS price_lkr INTEGER NOT NULL DEFAULT 1000,
  ADD COLUMN IF NOT EXISTS download_status TEXT NOT NULL DEFAULT 'none' CHECK (download_status IN ('none', 'pending', 'approved', 'rejected'));

-- Allow Admins to update download_status on any lesson_plan
DROP POLICY IF EXISTS "Admins can update any lesson plan" ON public.lesson_plans;
CREATE POLICY "Admins can update any lesson plan"
  ON public.lesson_plans
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 2. Create annual_schemes table (Full 3-Term 2027 Annual Scheme of Work)
CREATE TABLE IF NOT EXISTS public.annual_schemes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('Tamil', 'Sinhala', 'English')),
  section TEXT NOT NULL DEFAULT 'secondary' CHECK (section IN ('secondary', 'primary', 'reform_g6')),
  school_type TEXT NOT NULL DEFAULT 'Sinhala & Tamil Schools',
  school TEXT NOT NULL,
  teacher_name TEXT NOT NULL,
  grade TEXT NOT NULL,
  subject TEXT NOT NULL,
  weekly_periods INTEGER NOT NULL DEFAULT 5,
  annual_periods INTEGER NOT NULL DEFAULT 150,
  plan_mode TEXT NOT NULL DEFAULT 'full' CHECK (plan_mode IN ('full', 'template')),
  price_lkr INTEGER NOT NULL DEFAULT 1000,
  download_status TEXT NOT NULL DEFAULT 'none' CHECK (download_status IN ('none', 'pending', 'approved', 'rejected')),
  calendar_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  generated_content JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_annual_schemes_user_created
  ON public.annual_schemes (user_id, created_at DESC);

ALTER TABLE public.annual_schemes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own annual schemes" ON public.annual_schemes;
CREATE POLICY "Users can view own annual schemes"
  ON public.annual_schemes FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own annual schemes" ON public.annual_schemes;
CREATE POLICY "Users can create own annual schemes"
  ON public.annual_schemes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own annual schemes" ON public.annual_schemes;
CREATE POLICY "Users can update own annual schemes"
  ON public.annual_schemes FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own annual schemes" ON public.annual_schemes;
CREATE POLICY "Users can delete own annual schemes"
  ON public.annual_schemes FOR DELETE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all annual schemes" ON public.annual_schemes;
CREATE POLICY "Admins can view all annual schemes"
  ON public.annual_schemes FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can update any annual scheme" ON public.annual_schemes;
CREATE POLICY "Admins can update any annual scheme"
  ON public.annual_schemes FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete any annual scheme" ON public.annual_schemes;
CREATE POLICY "Admins can delete any annual scheme"
  ON public.annual_schemes FOR DELETE
  USING (public.is_admin());

-- 3. Global App Settings table (controls Admin Download Approval Gate)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone authenticated can read app settings" ON public.app_settings;
CREATE POLICY "Anyone authenticated can read app settings"
  ON public.app_settings FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Admins can manage app settings" ON public.app_settings;
CREATE POLICY "Admins can manage app settings"
  ON public.app_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.app_settings (key, value)
VALUES (
  'download_gate',
  '{"require_approval": false, "template_price_lkr": 500, "full_price_lkr": 1000, "contact_phone": ""}'::jsonb
)
ON CONFLICT (key) DO NOTHING;
