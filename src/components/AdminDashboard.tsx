"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Users,
  FileText,
  CheckCircle2,
  Ban,
  Search,
  ArrowLeft,
  LogOut,
  Trash2,
  RefreshCw,
  Crown,
  UserCheck,
  AlertCircle,
  KeyRound,
  XCircle,
  CalendarDays,
  Plus,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  DEFAULT_SCHOOL_CALENDARS,
  type SchoolCalendarEntry,
} from "@/lib/calendars";
import type {
  AnnualSchemeRecord,
  DownloadGateSettings,
  DownloadStatus,
  LessonPlanRecord,
  Profile,
  UserRole,
} from "@/types/lesson-plan";

export function AdminDashboard() {
  const router = useRouter();
  const supabaseReady = isSupabaseConfigured();

  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentEmail, setCurrentEmail] = useState<string | null>(null);

  const [users, setUsers] = useState<Profile[]>([]);
  const [plans, setPlans] = useState<LessonPlanRecord[]>([]);
  const [annualSchemes, setAnnualSchemes] = useState<AnnualSchemeRecord[]>([]);
  const [downloadGate, setDownloadGate] = useState<DownloadGateSettings>({
    require_approval: false,
    template_price_lkr: 500,
    full_price_lkr: 1000,
  });
  const [savingGate, setSavingGate] = useState(false);
  const [calendars, setCalendars] = useState<SchoolCalendarEntry[]>(
    DEFAULT_SCHOOL_CALENDARS
  );
  const [newCalYear, setNewCalYear] = useState(2028);
  const [newCalType, setNewCalType] = useState("Sinhala & Tamil Schools");
  const [newCalT1Start, setNewCalT1Start] = useState("2028-01-03");
  const [newCalT2Start, setNewCalT2Start] = useState("2028-04-24");
  const [newCalT3Start, setNewCalT3Start] = useState("2028-08-28");
  const [newCalDays, setNewCalDays] = useState<[number, number, number]>([
    65, 66, 66,
  ]);
  const [savingCal, setSavingCal] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "users" | "approvals" | "calendars" | "plans"
  >("users");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    setError(null);
    const supabase = createClient();

    const [
      { data: profilesData, error: profErr },
      { data: plansData, error: plansErr },
      { data: annualData },
      { data: settingsData },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("lesson_plans")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("annual_schemes")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("app_settings")
        .select("key, value")
        .in("key", ["download_gate", "school_calendars"]),
    ]);

    if (profErr) {
      setError(`Could not load users: ${profErr.message}`);
    } else if (profilesData) {
      setUsers(profilesData as Profile[]);
    }

    if (plansErr) {
      setError(`Could not load lesson plans: ${plansErr.message}`);
    } else if (plansData) {
      setPlans(plansData as LessonPlanRecord[]);
    }

    if (annualData) {
      setAnnualSchemes(annualData as AnnualSchemeRecord[]);
    }

    if (settingsData) {
      const gateRow = settingsData.find((r) => r.key === "download_gate");
      if (gateRow?.value) {
        setDownloadGate(gateRow.value as DownloadGateSettings);
      }
      const calRow = settingsData.find((r) => r.key === "school_calendars");
      if (Array.isArray(calRow?.value) && calRow.value.length > 0) {
        setCalendars(calRow.value as SchoolCalendarEntry[]);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      if (!supabaseReady) {
        if (active) {
          setAuthorized(false);
          setLoading(false);
        }
        return;
      }

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        router.replace("/login");
        return;
      }

      setCurrentUserId(user.id);
      setCurrentEmail(user.email || null);

      const { data: myProfile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (!active) return;

      if (myProfile?.role !== "admin" || myProfile?.is_active === false) {
        setAuthorized(false);
        setLoading(false);
        return;
      }

      setAuthorized(true);
      await loadAdminData();
      if (active) setLoading(false);
    }

    init();
    return () => {
      active = false;
    };
  }, [supabaseReady, router, loadAdminData]);

  async function toggleUserActive(target: Profile) {
    if (target.id === currentUserId) return;
    setBusyId(target.id);
    setError(null);
    try {
      const nextActive = target.is_active === false;
      const supabase = createClient();
      const { error: err } = await supabase
        .from("profiles")
        .update({ is_active: nextActive })
        .eq("id", target.id);

      if (err) throw new Error(err.message);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.id ? { ...u, is_active: nextActive } : u
        )
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update status.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleUserRole(target: Profile) {
    if (target.id === currentUserId) return;
    setBusyId(target.id);
    setError(null);
    try {
      const nextRole: UserRole =
        target.role === "admin" ? "teacher" : "admin";
      const supabase = createClient();
      const { error: err } = await supabase
        .from("profiles")
        .update({ role: nextRole })
        .eq("id", target.id);

      if (err) throw new Error(err.message);
      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, role: nextRole } : u))
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update role.");
    } finally {
      setBusyId(null);
    }
  }

  async function deletePlanAsAdmin(planId: string) {
    if (!window.confirm("Delete this lesson plan permanently?")) return;
    setBusyId(planId);
    try {
      const supabase = createClient();
      const { error: err } = await supabase
        .from("lesson_plans")
        .delete()
        .eq("id", planId);
      if (err) throw new Error(err.message);
      setPlans((prev) => prev.filter((p) => p.id !== planId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete plan.");
    } finally {
      setBusyId(null);
    }
  }

  async function saveDownloadGate(next: DownloadGateSettings) {
    setSavingGate(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: err } = await supabase
        .from("app_settings")
        .upsert({ key: "download_gate", value: next });
      if (err) throw new Error(err.message);
      setDownloadGate(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save gate settings.");
    } finally {
      setSavingGate(false);
    }
  }

  async function updateDownloadApproval(
    table: "lesson_plans" | "annual_schemes",
    id: string,
    status: DownloadStatus
  ) {
    setBusyId(id);
    setError(null);
    try {
      const supabase = createClient();
      const { error: err } = await supabase
        .from(table)
        .update({ download_status: status })
        .eq("id", id);
      if (err) throw new Error(err.message);

      if (table === "lesson_plans") {
        setPlans((prev) =>
          prev.map((p) => (p.id === id ? { ...p, download_status: status } : p))
        );
      } else {
        setAnnualSchemes((prev) =>
          prev.map((s) => (s.id === id ? { ...s, download_status: status } : s))
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update approval.");
    } finally {
      setBusyId(null);
    }
  }

  async function saveCalendarsList(next: SchoolCalendarEntry[]) {
    setSavingCal(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: err } = await supabase
        .from("app_settings")
        .upsert({ key: "school_calendars", value: next });
      if (err) throw new Error(err.message);
      setCalendars(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save calendars.");
    } finally {
      setSavingCal(false);
    }
  }

  async function handleAddCalendar(e: React.FormEvent) {
    e.preventDefault();
    const isMuslim = newCalType.toLowerCase().includes("muslim");
    const entry: SchoolCalendarEntry = {
      id: `${newCalYear}-${Date.now()}`,
      year: newCalYear,
      type: newCalType,
      labelTa: isMuslim
        ? `முஸ்லிம் பாடசாலைகள் – ${newCalYear}`
        : `${newCalType === "Sinhala & Tamil Schools" ? "சிங்கள, தமிழ் மொழிமூலப் பாடசாலைகள்" : newCalType} – ${newCalYear}`,
      labelSi: isMuslim
        ? `මුස්ලිම් පාසල් – ${newCalYear}`
        : `${newCalType === "Sinhala & Tamil Schools" ? "සිංහල හා දෙමළ පාසල්" : newCalType} – ${newCalYear}`,
      labelEn: `${newCalType} – ${newCalYear}`,
      starts: [newCalT1Start, newCalT2Start, newCalT3Start],
      days: [...newCalDays] as [number, number, number],
    };
    await saveCalendarsList([entry, ...calendars]);
  }

  async function handleDeleteCalendar(id: string) {
    if (calendars.length <= 1) return;
    await saveCalendarsList(calendars.filter((c) => c.id !== id));
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7fb]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 rounded-xl bg-blue-700 text-white flex items-center justify-center animate-pulse">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-medium text-slate-600">
            Verifying Administrator Access...
          </p>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7fb] px-4">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 mb-4">
            <Ban className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {currentEmail
              ? `Signed in as ${currentEmail}, which does not have Admin privileges.`
              : "Please sign in with an Administrator account."}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Lesson Planner
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const planCountByUser = plans.reduce<Record<string, number>>((acc, p) => {
    acc[p.user_id] = (acc[p.user_id] || 0) + 1;
    return acc;
  }, {});

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== "all" && (u.role || "teacher") !== roleFilter) {
      return false;
    }
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (u.full_name || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.school_name || "").toLowerCase().includes(q)
    );
  });

  const activeUsersCount = users.filter((u) => u.is_active !== false).length;
  const adminUsersCount = users.filter((u) => u.role === "admin").length;
  const tamilCount = plans.filter((p) => p.language === "Tamil").length;
  const sinhalaCount = plans.filter((p) => p.language === "Sinhala").length;
  const englishCount = plans.filter((p) => p.language === "English").length;

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7fb]">
      {/* Royal Blue Admin Navbar */}
      <header className="sticky top-0 z-30 border-b border-blue-950/15 bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-900 text-white shadow-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-blue-950 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="text-sm sm:text-base font-bold tracking-tight">
                Admin Control Panel
              </div>
              <div className="text-[11px] text-blue-200 hidden sm:block">
                SL Lesson Plan Studio · User & Content Management
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Teacher Studio</span>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {error && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>Total Teachers</span>
              <Users className="h-4 w-4 text-blue-700" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">
              {users.length}
            </div>
            <p className="mt-1 text-xs text-slate-500">Registered accounts</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>Active Accounts</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">
              {activeUsersCount}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {users.length - activeUsersCount} suspended
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>Admin Accounts</span>
              <Crown className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">
              {adminUsersCount}
            </div>
            <p className="mt-1 text-xs text-slate-500 truncate">
              {currentEmail}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>Lesson Plans</span>
              <FileText className="h-4 w-4 text-blue-700" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">
              {plans.length}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              TA: {tamilCount} · SI: {sinhalaCount} · EN: {englishCount}
            </p>
          </div>
        </div>

        {/* Tabs + Refresh */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setActiveTab("users")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                activeTab === "users"
                  ? "bg-blue-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Users className="h-4 w-4" />
              User Management ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("approvals")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                activeTab === "approvals"
                  ? "bg-blue-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <KeyRound className="h-4 w-4" />
              Download Approvals (
              {plans.filter((p) => p.download_status === "pending").length +
                annualSchemes.filter((s) => s.download_status === "pending")
                  .length}
              )
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("calendars")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                activeTab === "calendars"
                  ? "bg-blue-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <CalendarDays className="h-4 w-4" />
              Calendars ({calendars.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("plans")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                activeTab === "plans"
                  ? "bg-blue-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileText className="h-4 w-4" />
              All Lesson Plans ({plans.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => loadAdminData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Data
          </button>
        </div>

        {activeTab === "calendars" ? (
          <section className="space-y-4">
            <form
              onSubmit={handleAddCalendar}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Add School Calendar for Any Year (2028, 2029, 2030...)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Every calendar you add here immediately becomes available to
                  all teachers in the Annual Scheme Generator.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Academic Year
                  </label>
                  <input
                    type="number"
                    min={2025}
                    max={2050}
                    required
                    value={newCalYear}
                    onChange={(e) => {
                      const yr = Number(e.target.value) || 2028;
                      setNewCalYear(yr);
                      setNewCalT1Start(`${yr}-01-04`);
                      setNewCalT2Start(`${yr}-04-26`);
                      setNewCalT3Start(`${yr}-08-30`);
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    School Calendar Type
                  </label>
                  <select
                    value={newCalType}
                    onChange={(e) => setNewCalType(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Sinhala & Tamil Schools">
                      Sinhala & Tamil Schools (சிங்கள, தமிழ் பாடசாலைகள்)
                    </option>
                    <option value="Muslim Schools">
                      Muslim Schools (முஸ்லிம் பாடசாலைகள்)
                    </option>
                    <option value="International / Private Schools">
                      International / Private Schools
                    </option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    label: "Term 1 Start & Days",
                    start: newCalT1Start,
                    setStart: setNewCalT1Start,
                    dayIdx: 0,
                  },
                  {
                    label: "Term 2 Start & Days",
                    start: newCalT2Start,
                    setStart: setNewCalT2Start,
                    dayIdx: 1,
                  },
                  {
                    label: "Term 3 Start & Days",
                    start: newCalT3Start,
                    setStart: setNewCalT3Start,
                    dayIdx: 2,
                  },
                ].map((t) => (
                  <div
                    key={t.dayIdx}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5"
                  >
                    <div className="text-xs font-bold text-slate-700">
                      {t.label}
                    </div>
                    <input
                      type="date"
                      required
                      value={t.start}
                      onChange={(e) => t.setStart(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      max={120}
                      required
                      value={newCalDays[t.dayIdx]}
                      onChange={(e) => {
                        const next = [...newCalDays] as [
                          number,
                          number,
                          number
                        ];
                        next[t.dayIdx] = Math.max(
                          1,
                          Number(e.target.value) || 60
                        );
                        setNewCalDays(next);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingCal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  {savingCal ? "Saving..." : `Add ${newCalYear} Calendar`}
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Year</th>
                    <th className="px-4 py-3 font-semibold">Calendar</th>
                    <th className="px-4 py-3 font-semibold">Term Starts</th>
                    <th className="px-4 py-3 font-semibold">School Days</th>
                    <th className="px-4 py-3 font-semibold text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {calendars.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-extrabold text-blue-800">
                        {c.year}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {c.labelEn}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {c.starts.join(" · ")}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                        {c.days.join(" + ")} ={" "}
                        {c.days[0] + c.days[1] + c.days[2]}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={savingCal || calendars.length <= 1}
                          onClick={() => handleDeleteCalendar(c.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : activeTab === "approvals" ? (
          <section className="space-y-4">
            {/* Master Download Approval Toggle & Pricing */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Download Approval Gate & Pricing (Rs. 500 / Rs. 1000)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  When ON, teachers can preview for free but need your Admin
                  approval before downloading PDF or Word files. Admins always
                  download freely.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={savingGate}
                    checked={downloadGate.require_approval}
                    onChange={(e) =>
                      saveDownloadGate({
                        ...downloadGate,
                        require_approval: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-blue-700"
                  />
                  Require Approval
                </label>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-500">Template Rs.</span>
                  <input
                    type="number"
                    value={downloadGate.template_price_lkr}
                    onChange={(e) =>
                      setDownloadGate({
                        ...downloadGate,
                        template_price_lkr: Number(e.target.value) || 500,
                      })
                    }
                    onBlur={() => saveDownloadGate(downloadGate)}
                    className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-500">Full Rs.</span>
                  <input
                    type="number"
                    value={downloadGate.full_price_lkr}
                    onChange={(e) =>
                      setDownloadGate({
                        ...downloadGate,
                        full_price_lkr: Number(e.target.value) || 1000,
                      })
                    }
                    onBlur={() => saveDownloadGate(downloadGate)}
                    className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Combined Approval Queue */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Type & Subject</th>
                      <th className="px-4 py-3 font-semibold">Teacher & School</th>
                      <th className="px-4 py-3 font-semibold">Mode / Price</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">
                        Decision
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[
                      ...annualSchemes.map((s) => ({
                        table: "annual_schemes" as const,
                        id: s.id,
                        label: `Annual 2027 · ${s.subject} (${s.grade})`,
                        teacher: s.teacher_name,
                        school: s.school,
                        mode: s.plan_mode,
                        price: s.price_lkr,
                        status: s.download_status || "none",
                      })),
                      ...plans.map((p) => ({
                        table: "lesson_plans" as const,
                        id: p.id,
                        label: `Lesson Plan · ${p.subject} (${p.grade})`,
                        teacher: p.teacher_name,
                        school: p.school,
                        mode: p.plan_mode || "full",
                        price: p.price_lkr || 1000,
                        status: p.download_status || "none",
                      })),
                    ].map((row) => (
                      <tr key={`${row.table}-${row.id}`} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {row.label}
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-800">{row.teacher}</div>
                          <div className="text-xs text-slate-500">
                            {row.school}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                          {row.mode === "template" ? "Template" : "Full"} · Rs.{" "}
                          {row.price}/=
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                              row.status === "approved"
                                ? "bg-emerald-50 text-emerald-800"
                                : row.status === "pending"
                                ? "bg-amber-100 text-amber-900"
                                : row.status === "rejected"
                                ? "bg-red-50 text-red-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === row.id}
                              onClick={() =>
                                updateDownloadApproval(
                                  row.table,
                                  row.id,
                                  "approved"
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busyId === row.id}
                              onClick={() =>
                                updateDownloadApproval(
                                  row.table,
                                  row.id,
                                  "rejected"
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : activeTab === "users" ? (
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {/* Search & Role Filter */}
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3 justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by teacher name, email, or school..."
                  className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                />
              </div>

              <div className="flex items-center gap-1.5">
                {(["all", "admin", "teacher"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
                      roleFilter === r
                        ? "bg-blue-700 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Users Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Teacher</th>
                    <th className="px-4 py-3 font-semibold">School</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Plans</th>
                    <th className="px-4 py-3 font-semibold text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        No users match your search.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSelf = u.id === currentUserId;
                      const isAdmin = u.role === "admin";
                      const isActive = u.is_active !== false;
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">
                              {u.full_name || "Unnamed Teacher"}
                              {isSelf && (
                                <span className="ml-1.5 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">
                              {u.email || u.id}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {u.school_name || "—"}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                isAdmin
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-blue-50 text-blue-800"
                              }`}
                            >
                              {isAdmin && <Crown className="h-3 w-3" />}
                              {isAdmin ? "Admin" : "Teacher"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                isActive
                                  ? "bg-emerald-50 text-emerald-800"
                                  : "bg-red-50 text-red-700"
                              }`}
                            >
                              {isActive ? "Active" : "Suspended"}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-700">
                            {planCountByUser[u.id] || 0}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isSelf ? (
                              <span className="text-xs text-slate-400">
                                Protected
                              </span>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyId === u.id}
                                  onClick={() => toggleUserRole(u)}
                                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                                >
                                  {isAdmin ? "Make Teacher" : "Make Admin"}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === u.id}
                                  onClick={() => toggleUserActive(u)}
                                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                                    isActive
                                      ? "bg-red-50 text-red-700 hover:bg-red-100"
                                      : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                  }`}
                                >
                                  {isActive ? (
                                    <>
                                      <Ban className="h-3 w-3" />
                                      Suspend
                                    </>
                                  ) : (
                                    <>
                                      <UserCheck className="h-3 w-3" />
                                      Activate
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Subject & Grade</th>
                    <th className="px-4 py-3 font-semibold">Teacher & School</th>
                    <th className="px-4 py-3 font-semibold">Language</th>
                    <th className="px-4 py-3 font-semibold">Periods</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                    <th className="px-4 py-3 font-semibold text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {plans.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        No lesson plans generated yet.
                      </td>
                    </tr>
                  ) : (
                    plans.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {p.subject} ({p.grade})
                          </div>
                          <div className="text-xs text-slate-500">
                            {p.term}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-800">{p.teacher_name}</div>
                          <div className="text-xs text-slate-500">
                            {p.school}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                            {p.language}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {p.total_periods} × {p.minutes_per_period}m
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {new Date(p.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => deletePlanAsAdmin(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
