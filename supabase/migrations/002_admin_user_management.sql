-- ============================================================================
-- 002_admin_user_management.sql
-- Adds Role-Based Access Control (Admin / Teacher) & User Management
-- Run in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Extend profiles table with email, role, and is_active
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'teacher' CHECK (role IN ('teacher', 'admin')),
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- Backfill email for any existing users from auth.users
UPDATE public.profiles p
SET email = COALESCE(u.email, '')
FROM auth.users u
WHERE p.id = u.id AND (p.email IS NULL OR p.email = '');

-- Ensure designated primary admin account gets admin role automatically if already registered
UPDATE public.profiles
SET role = 'admin', is_active = TRUE
WHERE LOWER(email) = 'nnjanarthanan@gmail.com';

-- 2. Update handle_new_user() trigger so new signups store email and auto-assign admin to designated email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  assigned_role TEXT;
BEGIN
  IF LOWER(COALESCE(NEW.email, '')) = 'nnjanarthanan@gmail.com' THEN
    assigned_role := 'admin';
  ELSE
    assigned_role := 'teacher';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, school_name, default_language, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'school_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'default_language', 'ta'),
    assigned_role,
    TRUE
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email = EXCLUDED.email,
    role = CASE WHEN LOWER(EXCLUDED.email) = 'nnjanarthanan@gmail.com' THEN 'admin' ELSE public.profiles.role END;

  RETURN NEW;
END;
$$;

-- 3. Helper function to check admin role without triggering RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = TRUE
  );
$$;

-- 4. Admin RLS policies for profiles
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
  ON public.profiles
  FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile"
  ON public.profiles
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. Admin RLS policies for lesson_plans (analytics & moderation)
DROP POLICY IF EXISTS "Admins can view all lesson plans" ON public.lesson_plans;
CREATE POLICY "Admins can view all lesson plans"
  ON public.lesson_plans
  FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete any lesson plan" ON public.lesson_plans;
CREATE POLICY "Admins can delete any lesson plan"
  ON public.lesson_plans
  FOR DELETE
  USING (public.is_admin());
