-- ============================================================================
-- 003_school_logo_and_term_schemes.sql
-- Adds school_logo_url to profiles + term_schemes table for 12-week Term Plans
-- Run in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS school_logo_url TEXT;

CREATE TABLE IF NOT EXISTS public.term_schemes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('Tamil', 'Sinhala', 'English')),
  school TEXT NOT NULL,
  teacher_name TEXT NOT NULL,
  grade TEXT NOT NULL,
  subject TEXT NOT NULL,
  term TEXT NOT NULL CHECK (term IN ('Term 1', 'Term 2', 'Term 3')),
  total_weeks INTEGER NOT NULL DEFAULT 12 CHECK (total_weeks >= 1 AND total_weeks <= 20),
  periods_per_week INTEGER NOT NULL DEFAULT 5 CHECK (periods_per_week >= 1 AND periods_per_week <= 20),
  notes TEXT,
  generated_content JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_term_schemes_user_created
  ON public.term_schemes (user_id, created_at DESC);

ALTER TABLE public.term_schemes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own term schemes" ON public.term_schemes;
CREATE POLICY "Users can view own term schemes"
  ON public.term_schemes
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own term schemes" ON public.term_schemes;
CREATE POLICY "Users can create own term schemes"
  ON public.term_schemes
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own term schemes" ON public.term_schemes;
CREATE POLICY "Users can delete own term schemes"
  ON public.term_schemes
  FOR DELETE
  USING (auth.uid() = user_id);
