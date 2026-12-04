# Sri Lankan Multi-Period Lesson Plan Studio (பாடத்திட்டம் / පාඩම් සැලැස්ම)

A mobile-first, trilingual (**Tamil**, **Sinhala**, **English**) web application built with **Next.js (App Router)**, **Tailwind CSS**, **Supabase**, and **Google Gemini (`gemini-2.5-flash`)** for Sri Lankan school teachers to generate official **NIE 5E Multi-Period Lesson Plans** and export them directly to A4 PDF.

## Quick Setup Guide (3 Steps)

### 1. Create Supabase Project & Run SQL Migration
1. Create a free project at [supabase.com](https://supabase.com/).
2. Open **SQL Editor → New Query**, paste the contents of `supabase/migrations/001_initial_schema.sql`, and click **Run**.
   - Creates `profiles` and `lesson_plans` tables with Row Level Security (RLS).
   - Creates the private `textbook-uploads` storage bucket (max 5 MB per file) with per-user RLS policies.
3. Copy your **Project URL** and **Anon Key** from **Project Settings → API** into `.env.local`:
   ```bash
   cp .env.example .env.local
   ```

### 2. Deploy the Gemini AI Edge Function
1. Get a free Gemini API key at [aistudio.google.com](https://aistudio.google.com/).
2. In **Supabase Dashboard → Edge Functions → Secrets**, add:
   - `GEMINI_API_KEY` = your Gemini API key
3. Deploy the Edge Function using the Supabase CLI:
   ```bash
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase functions deploy generate-lesson-plan
   ```

### 3. Run Locally
```bash
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000). Even before adding Supabase credentials, the app launches in **Demo Preview Mode** so you can test the Tamil, Sinhala, and English NIE layouts, inline editing, and one-click PDF export immediately.
