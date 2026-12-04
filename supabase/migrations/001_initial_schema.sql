-- ============================================================================
-- Sri Lankan Multi-Period Lesson Plan App — Supabase Database & Storage Setup
-- Run this entire script in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- Enable UUID generation extension (usually already enabled on Supabase)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. PROFILES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  school_name TEXT NOT NULL DEFAULT '',
  default_language TEXT NOT NULL DEFAULT 'ta' CHECK (default_language IN ('ta', 'si', 'en')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Automatically create a profile row whenever a new user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, school_name, default_language)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'school_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'default_language', 'ta')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 2. LESSON_PLANS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.lesson_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('Tamil', 'Sinhala', 'English')),
  school TEXT NOT NULL,
  teacher_name TEXT NOT NULL,
  grade TEXT NOT NULL,
  subject TEXT NOT NULL,
  term TEXT NOT NULL CHECK (term IN ('Term 1', 'Term 2', 'Term 3')),
  minutes_per_period INTEGER NOT NULL DEFAULT 40 CHECK (minutes_per_period > 0 AND minutes_per_period <= 240),
  total_periods INTEGER NOT NULL CHECK (total_periods >= 1 AND total_periods <= 20),
  period_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  source_file_url TEXT,
  page_from INTEGER,
  page_to INTEGER,
  generated_content JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast teacher dashboard queries
CREATE INDEX IF NOT EXISTS idx_lesson_plans_user_created
  ON public.lesson_plans (user_id, created_at DESC);

ALTER TABLE public.lesson_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own lesson plans" ON public.lesson_plans;
CREATE POLICY "Users can view their own lesson plans"
  ON public.lesson_plans
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create their own lesson plans" ON public.lesson_plans;
CREATE POLICY "Users can create their own lesson plans"
  ON public.lesson_plans
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own lesson plans" ON public.lesson_plans;
CREATE POLICY "Users can update their own lesson plans"
  ON public.lesson_plans
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own lesson plans" ON public.lesson_plans;
CREATE POLICY "Users can delete their own lesson plans"
  ON public.lesson_plans
  FOR DELETE
  USING (auth.uid() = user_id);

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_lesson_plans_updated_at ON public.lesson_plans;
CREATE TRIGGER set_lesson_plans_updated_at
  BEFORE UPDATE ON public.lesson_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 3. STORAGE BUCKET: textbook-uploads (Private, Max 5MB per file)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'textbook-uploads',
  'textbook-uploads',
  FALSE,
  5242880, -- 5 MB
  ARRAY[
    'application/pdf',
    'text/plain',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS policies: users can only manage files inside their own folder: <user_id>/<filename>
DROP POLICY IF EXISTS "Teachers can upload own textbook files" ON storage.objects;
CREATE POLICY "Teachers can upload own textbook files"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'textbook-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Teachers can view own textbook files" ON storage.objects;
CREATE POLICY "Teachers can view own textbook files"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'textbook-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Teachers can update own textbook files" ON storage.objects;
CREATE POLICY "Teachers can update own textbook files"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'textbook-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Teachers can delete own textbook files" ON storage.objects;
CREATE POLICY "Teachers can delete own textbook files"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'textbook-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
