"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpenCheck,
  Sparkles,
  History,
  LogOut,
  LogIn,
  Info,
  User as UserIcon,
  ShieldCheck,
  Ban,
  CalendarRange,
  CalendarDays,
  Settings,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { generateDemoLessonPlan } from "@/lib/demo-generator";
import { languageCodeToName } from "@/lib/i18n";
import {
  DEFAULT_SCHOOL_CALENDARS,
  type SchoolCalendarEntry,
} from "@/lib/calendars";
import { LessonPlanForm } from "@/components/LessonPlanForm";
import { LessonPlanPreview } from "@/components/LessonPlanPreview";
import { SavedPlansList } from "@/components/SavedPlansList";
import { TermSchemeGenerator } from "@/components/TermSchemeGenerator";
import { AnnualSchemeGenerator } from "@/components/AnnualSchemeGenerator";
import { ProfileSettingsModal } from "@/components/ProfileSettingsModal";
import type {
  DownloadGateSettings,
  LessonLanguage,
  LessonPlanFormInput,
  LessonPlanRecord,
  Profile,
} from "@/types/lesson-plan";

const DEMO_STORAGE_KEY = "sl_lesson_plans_demo_v1";

export function DashboardClient() {
  const router = useRouter();
  const supabaseReady = isSupabaseConfigured();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [demoMode, setDemoMode] = useState(!supabaseReady);

  const [activeTab, setActiveTab] = useState<
    "generator" | "annual_2027" | "term_scheme" | "history"
  >("generator");
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [downloadGate, setDownloadGate] = useState<DownloadGateSettings>({
    require_approval: false,
    template_price_lkr: 500,
    full_price_lkr: 1000,
  });
  const [schoolCalendars, setSchoolCalendars] = useState<SchoolCalendarEntry[]>(
    DEFAULT_SCHOOL_CALENDARS
  );
  const [savedPlans, setSavedPlans] = useState<LessonPlanRecord[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<LessonPlanRecord | null>(
    null
  );

  const [generating, setGenerating] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPlansFromSupabase = useCallback(async () => {
    setLoadingPlans(true);
    try {
      const supabase = createClient();
      const { data, error: fetchError } = await supabase
        .from("lesson_plans")
        .select("*")
        .order("created_at", { ascending: false });

      if (!fetchError && data) {
        setSavedPlans(data as LessonPlanRecord[]);
      }
    } finally {
      setLoadingPlans(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      if (!supabaseReady) {
        // Load demo plans from localStorage
        try {
          const raw = localStorage.getItem(DEMO_STORAGE_KEY);
          if (raw && active) {
            setSavedPlans(JSON.parse(raw));
          }
        } catch {
          // ignore localStorage errors
        }
        if (active) {
          setDemoMode(true);
          setCheckingAuth(false);
        }
        return;
      }

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        // Check if user explicitly entered demo mode via query string
        const isDemoParam =
          typeof window !== "undefined" &&
          new URLSearchParams(window.location.search).get("demo") === "1";
        if (isDemoParam) {
          setDemoMode(true);
          setCheckingAuth(false);
          return;
        }
        router.replace("/login");
        return;
      }

      setUserId(user.id);
      setUserEmail(user.email || null);
      setDemoMode(false);

      // Load teacher profile
      const { data: prof } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (prof && active) {
        setProfile(prof as Profile);
      }

      // Load global download approval gate & multi-year school calendars
      const { data: settingsRows } = await supabase
        .from("app_settings")
        .select("key, value")
        .in("key", ["download_gate", "school_calendars"]);
      if (settingsRows && active) {
        const gate = settingsRows.find((r) => r.key === "download_gate");
        if (gate?.value) setDownloadGate(gate.value as DownloadGateSettings);
        const cals = settingsRows.find((r) => r.key === "school_calendars");
        if (Array.isArray(cals?.value) && cals.value.length > 0) {
          setSchoolCalendars(cals.value as SchoolCalendarEntry[]);
        }
      }

      await loadPlansFromSupabase();
      if (active) setCheckingAuth(false);
    }

    init();
    return () => {
      active = false;
    };
  }, [supabaseReady, router, loadPlansFromSupabase]);

  function persistDemoPlans(plans: LessonPlanRecord[]) {
    setSavedPlans(plans);
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(plans));
    } catch {
      // ignore quota errors
    }
  }

  async function handleGenerate(
    form: LessonPlanFormInput,
    file: File | null
  ) {
    setError(null);
    setGenerating(true);

    try {
      if (demoMode || !supabaseReady) {
        // Simulate brief AI generation latency in Demo Mode
        await new Promise((r) => setTimeout(r, 650));
        const demoPlan = generateDemoLessonPlan(form);
        persistDemoPlans([demoPlan, ...savedPlans]);
        setSelectedPlan(demoPlan);
        return;
      }

      const supabase = createClient();
      let storagePath: string | null = null;
      let mimeType: string | null = null;

      // Upload attached file to private textbook-uploads bucket
      if (file && userId) {
        const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        storagePath = `${userId}/${Date.now()}-${sanitizedName}`;
        mimeType = file.type || "application/pdf";

        const { error: uploadError } = await supabase.storage
          .from("textbook-uploads")
          .upload(storagePath, file, {
            contentType: mimeType,
            upsert: false,
          });

        if (uploadError) {
          throw new Error(
            `Failed to upload textbook file: ${uploadError.message}`
          );
        }
      }

      // Invoke Supabase Edge Function: generate-lesson-plan
      const { data, error: fnError } = await supabase.functions.invoke(
        "generate-lesson-plan",
        {
          body: {
            language: form.language,
            school: form.school,
            teacher_name: form.teacher_name,
            grade: form.grade,
            subject: form.subject,
            term: form.term,
            minutes_per_period: form.minutes_per_period,
            total_periods: form.total_periods,
            period_dates: form.period_dates,
            notes: form.notes || undefined,
            section: form.section,
            plan_mode: form.plan_mode,
            lp_format: form.lp_format,
            source_file_url: form.source_url || undefined,
            source_storage_path: storagePath || undefined,
            source_mime_type: mimeType || undefined,
            page_from: form.page_from ? Number(form.page_from) : null,
            page_to: form.page_to ? Number(form.page_to) : null,
          },
        }
      );

      if (fnError) {
        throw new Error(
          fnError.message ||
            "Edge Function failed. Ensure generate-lesson-plan is deployed and GEMINI_API_KEY is set."
        );
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      const createdPlan = data?.lesson_plan as LessonPlanRecord | undefined;
      if (!createdPlan) {
        throw new Error("No lesson plan returned from server.");
      }

      setSavedPlans((prev) => [createdPlan, ...prev]);
      setSelectedPlan(createdPlan);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while generating the lesson plan."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleUpdatePlan(updated: LessonPlanRecord) {
    setSavingEdit(true);
    try {
      if (demoMode || !supabaseReady) {
        const next = savedPlans.map((p) => (p.id === updated.id ? updated : p));
        persistDemoPlans(next);
        setSelectedPlan(updated);
        return;
      }

      const supabase = createClient();
      const { error: updateErr } = await supabase
        .from("lesson_plans")
        .update({
          generated_content: updated.generated_content,
          period_dates: updated.generated_content.periods.map((p) => p.date),
        })
        .eq("id", updated.id);

      if (updateErr) {
        throw new Error(updateErr.message);
      }

      setSavedPlans((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      setSelectedPlan(updated);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeletePlan(id: string) {
    if (demoMode || !supabaseReady) {
      const next = savedPlans.filter((p) => p.id !== id);
      persistDemoPlans(next);
      return;
    }

    const supabase = createClient();
    const { error: delErr } = await supabase
      .from("lesson_plans")
      .delete()
      .eq("id", id);

    if (!delErr) {
      setSavedPlans((prev) => prev.filter((p) => p.id !== id));
    }
  }

  async function handleSaveProfile(updated: Partial<Profile>) {
    if (demoMode || !supabaseReady || !userId) {
      setProfile((prev) => ({
        id: prev?.id || "demo-teacher",
        full_name: updated.full_name ?? prev?.full_name ?? "",
        school_name: updated.school_name ?? prev?.school_name ?? "",
        default_language:
          updated.default_language ?? prev?.default_language ?? "ta",
        school_logo_url:
          updated.school_logo_url !== undefined
            ? updated.school_logo_url
            : prev?.school_logo_url,
      }));
      return;
    }

    const supabase = createClient();
    const { error: updErr } = await supabase
      .from("profiles")
      .update({
        full_name: updated.full_name,
        school_name: updated.school_name,
        default_language: updated.default_language,
        school_logo_url: updated.school_logo_url,
      })
      .eq("id", userId);

    if (updErr) throw new Error(updErr.message);

    setProfile((prev) => (prev ? { ...prev, ...updated } : null));
  }

  async function handleSignOut() {
    if (supabaseReady) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    router.push("/login");
    router.refresh();
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7fb]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 rounded-xl bg-blue-700 text-white flex items-center justify-center animate-pulse">
            <BookOpenCheck className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-medium text-slate-600">
            Loading Sri Lankan Lesson Plan Studio...
          </p>
        </div>
      </div>
    );
  }

  const defaultLang: LessonLanguage = profile?.default_language
    ? languageCodeToName(profile.default_language)
    : "Tamil";

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7fb]">
      {/* Top Navbar (Hidden on Print) */}
      <header className="no-print sticky top-0 z-30 border-b border-blue-950/15 bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white shadow-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedPlan(null);
              setActiveTab("generator");
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 border border-white/20 text-amber-300 shrink-0">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="text-sm sm:text-base font-bold tracking-tight">
                SL Lesson Plan Studio
              </div>
              <div className="text-[11px] text-blue-100/85 font-tamil hidden sm:block">
                பாடத்திட்டம் · පාඩම් සැලැස්ම · NIE 5E
              </div>
            </div>
          </button>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 bg-blue-950/45 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setSelectedPlan(null);
                setActiveTab("generator");
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                activeTab === "generator" && !selectedPlan
                  ? "bg-white text-blue-950 shadow-xs"
                  : "text-blue-100 hover:text-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Generator</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedPlan(null);
                setActiveTab("annual_2027");
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                activeTab === "annual_2027" && !selectedPlan
                  ? "bg-white text-blue-950 shadow-xs"
                  : "text-blue-100 hover:text-white"
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Annual 2027</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedPlan(null);
                setActiveTab("term_scheme");
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                activeTab === "term_scheme" && !selectedPlan
                  ? "bg-white text-blue-950 shadow-xs"
                  : "text-blue-100 hover:text-white"
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Term Plan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedPlan(null);
                setActiveTab("history");
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                activeTab === "history" && !selectedPlan
                  ? "bg-white text-blue-950 shadow-xs"
                  : "text-blue-100 hover:text-white"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Saved</span>
              {savedPlans.length > 0 && (
                <span className="rounded-full bg-amber-400 px-1.5 py-0.2 text-[10px] font-bold text-blue-950">
                  {savedPlans.length}
                </span>
              )}
            </button>
          </nav>

          {/* Account / Profile / Sign Out */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10 transition cursor-pointer"
              title="School Logo & Profile Settings"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Logo & Profile</span>
            </button>
            {demoMode ? (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-blue-950 hover:bg-amber-300 transition"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
            ) : (
              <>
                {profile?.role === "admin" && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-blue-950 hover:bg-amber-300 transition"
                    title="Admin User Management"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Admin</span>
                  </Link>
                )}
                <div className="hidden md:flex items-center gap-1.5 text-xs text-blue-100/90 max-w-[160px] truncate">
                  <UserIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {profile?.full_name || userEmail}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10 transition cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6 sm:py-8">
        {demoMode && !selectedPlan && (
          <div className="no-print mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs sm:text-sm text-amber-950">
            <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Demo Preview Mode Active (Local Browser Storage)
              </p>
              <p className="mt-0.5 text-amber-900">
                You can test the full Tamil / Sinhala / English lesson plan
                form, inline editing, and official A4 PDF download right now. To
                enable live Gemini AI textbook processing and Supabase cloud
                sync, add your keys to{" "}
                <code className="font-mono font-semibold">.env.local</code> and
                run{" "}
                <code className="font-mono font-semibold">
                  supabase/migrations/001_initial_schema.sql
                </code>
                .
              </p>
            </div>
          </div>
        )}

        {!demoMode && profile?.is_active === false ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 mb-4">
              <Ban className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              Account Suspended
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Your teacher account has been temporarily deactivated by the
              administrator. Please contact the system admin to restore access.
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        ) : selectedPlan ? (
          <LessonPlanPreview
            plan={selectedPlan}
            onUpdatePlan={handleUpdatePlan}
            onBack={() => setSelectedPlan(null)}
            saving={savingEdit}
            schoolLogoUrl={profile?.school_logo_url || null}
            demoMode={demoMode}
            isAdmin={profile?.role === "admin"}
            downloadGate={downloadGate}
          />
        ) : activeTab === "annual_2027" ? (
          <AnnualSchemeGenerator
            defaultSchool={profile?.school_name || ""}
            defaultTeacher={profile?.full_name || ""}
            defaultLanguage={defaultLang}
            schoolLogoUrl={profile?.school_logo_url || null}
            demoMode={demoMode}
            isAdmin={profile?.role === "admin"}
            downloadGate={downloadGate}
            calendars={schoolCalendars}
          />
        ) : activeTab === "term_scheme" ? (
          <TermSchemeGenerator
            defaultSchool={profile?.school_name || ""}
            defaultTeacher={profile?.full_name || ""}
            defaultLanguage={defaultLang}
            schoolLogoUrl={profile?.school_logo_url || null}
            demoMode={demoMode}
          />
        ) : activeTab === "generator" ? (
          <div className="max-w-4xl mx-auto">
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Multi-Period Lesson Plan Generator
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Create official Sri Lankan NIE 5E lesson plans in{" "}
                <span className="font-tamil font-semibold text-blue-800">
                  தமிழ்
                </span>
                ,{" "}
                <span className="font-sinhala font-semibold text-blue-800">
                  සිංහල
                </span>
                , or{" "}
                <span className="font-semibold text-blue-800">English</span>{" "}
                and export directly to A4 PDF.
              </p>
            </div>

            <LessonPlanForm
              defaultSchool={profile?.school_name || ""}
              defaultTeacher={profile?.full_name || ""}
              defaultLanguage={defaultLang}
              onGenerate={handleGenerate}
              generating={generating}
              error={error}
            />
          </div>
        ) : (
          <div>
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Saved Lesson Plans
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Reopen, edit inline, print, or re-download any of your
                previously generated lesson plans.
              </p>
            </div>

            <SavedPlansList
              plans={savedPlans}
              loading={loadingPlans}
              onSelect={(plan) => setSelectedPlan(plan)}
              onDelete={handleDeletePlan}
              onCreateNew={() => setActiveTab("generator")}
            />
          </div>
        )}
      </main>

      {showProfileModal && (
        <ProfileSettingsModal
          profile={profile}
          onSave={handleSaveProfile}
          onClose={() => setShowProfileModal(false)}
        />
      )}
    </div>
  );
}
