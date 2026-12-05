"use client";

import { useRef, useState } from "react";
import {
  CalendarDays,
  Sparkles,
  Download,
  FileText,
  Printer,
  Share2,
  Loader2,
  AlertCircle,
  ArrowLeft,
  GraduationCap,
  Baby,
  Layers,
  Lock,
  CheckCircle2,
  Clock,
} from "lucide-react";
import {
  COMMON_SUBJECTS,
  GRADES,
  NIE_LABELS,
  getLanguageFontClass,
} from "@/lib/i18n";
import {
  DEFAULT_SCHOOL_CALENDARS,
  splitPeriodsAcrossTerms,
  type SchoolCalendarEntry,
} from "@/lib/calendars";
import { downloadAsWordDocument } from "@/lib/export-helpers";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  AnnualSchemeRecord,
  DownloadGateSettings,
  LessonLanguage,
  PlanMode,
  SchoolSection,
} from "@/types/lesson-plan";

interface AnnualSchemeGeneratorProps {
  defaultSchool?: string;
  defaultTeacher?: string;
  defaultLanguage?: LessonLanguage;
  schoolLogoUrl?: string | null;
  demoMode: boolean;
  isAdmin: boolean;
  downloadGate: DownloadGateSettings;
  calendars?: SchoolCalendarEntry[];
}

export function AnnualSchemeGenerator({
  defaultSchool = "",
  defaultTeacher = "",
  defaultLanguage = "Tamil",
  schoolLogoUrl,
  demoMode,
  isAdmin,
  downloadGate,
  calendars = DEFAULT_SCHOOL_CALENDARS,
}: AnnualSchemeGeneratorProps) {
  const exportRef = useRef<HTMLDivElement>(null);
  const activeCalendars =
    calendars && calendars.length > 0 ? calendars : DEFAULT_SCHOOL_CALENDARS;

  const availableYears = Array.from(
    new Set(activeCalendars.map((c) => c.year))
  ).sort((a, b) => b - a);

  const [language, setLanguage] = useState<LessonLanguage>(defaultLanguage);
  const [section, setSection] = useState<SchoolSection>("secondary");
  const [selectedYear, setSelectedYear] = useState<number>(
    availableYears[0] || 2027
  );
  const [selectedCalId, setSelectedCalId] = useState<string>(
    activeCalendars[0]?.id || "2027-st"
  );
  const initialCal =
    activeCalendars.find((c) => c.id === selectedCalId) || activeCalendars[0];

  const [starts, setStarts] = useState<[string, string, string]>([
    ...initialCal.starts,
  ] as [string, string, string]);
  const [days, setDays] = useState<[number, number, number]>([
    ...initialCal.days,
  ] as [number, number, number]);

  const yearCalendars = activeCalendars.filter((c) => c.year === selectedYear);
  const currentCal =
    yearCalendars.find((c) => c.id === selectedCalId) ||
    yearCalendars[0] ||
    activeCalendars[0];
  const schoolType = currentCal.type;

  const [school, setSchool] = useState(defaultSchool);
  const [teacherName, setTeacherName] = useState(defaultTeacher);
  const [grade, setGrade] = useState("Grade 10");
  const [subject, setSubject] = useState("Science");
  const [weeklyPeriods, setWeeklyPeriods] = useState(5);
  const [annualPeriods, setAnnualPeriods] = useState(150);
  const [planMode, setPlanMode] = useState<PlanMode>("full");
  const [notes, setNotes] = useState("");

  const [generating, setGenerating] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [requestingApproval, setRequestingApproval] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scheme, setScheme] = useState<AnnualSchemeRecord | null>(null);

  const termPeriods = splitPeriodsAcrossTerms(annualPeriods, days);
  const totalDays = days[0] + days[1] + days[2];

  function handleYearChange(yr: number) {
    setSelectedYear(yr);
    const matching = activeCalendars.filter((c) => c.year === yr);
    if (matching[0]) {
      setSelectedCalId(matching[0].id);
      setStarts([...matching[0].starts] as [string, string, string]);
      setDays([...matching[0].days] as [number, number, number]);
    }
  }

  function handleCalendarSelect(cal: SchoolCalendarEntry) {
    setSelectedCalId(cal.id);
    setStarts([...cal.starts] as [string, string, string]);
    setDays([...cal.days] as [number, number, number]);
  }

  function handleSectionChange(nextSec: SchoolSection) {
    setSection(nextSec);
    if (nextSec === "primary") {
      setGrade("Grade 4");
    } else if (nextSec === "reform_g6") {
      setGrade("Grade 6");
    } else {
      setGrade("Grade 10");
    }
  }

  function handleWeeklyChange(val: number) {
    const w = Math.max(1, Math.min(20, val || 1));
    setWeeklyPeriods(w);
    setAnnualPeriods(w * 30);
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGenerating(true);

    const calLabel =
      language === "Tamil"
        ? currentCal.labelTa
        : language === "Sinhala"
        ? currentCal.labelSi
        : currentCal.labelEn;

    try {
      if (demoMode || !isSupabaseConfigured()) {
        await new Promise((r) => setTimeout(r, 650));
        const terms = ([0, 1, 2] as const).map((tIdx) => {
          const termNo = (tIdx + 1) as 1 | 2 | 3;
          const label =
            language === "Tamil"
              ? ["முதலாம் தவணை", "இரண்டாம் தவணை", "மூன்றாம் தவணை"][tIdx]
              : language === "Sinhala"
              ? ["පළමු වාරය", "දෙවන වාරය", "තෙවන වාරය"][tIdx]
              : `Term ${termNo}`;
          const perRow = Math.max(2, Math.round(termPeriods[tIdx] / 4));
          return {
            term_number: termNo,
            term_label: label,
            start_date: starts[tIdx],
            school_days: days[tIdx],
            allocated_periods: termPeriods[tIdx],
            items: [1, 2, 3, 4].map((row) => ({
              week_range: `Week ${(row - 1) * 3 + 1}–${row * 3}`,
              code:
                section === "reform_g6"
                  ? `M${tIdx + 1}.${row}`
                  : `${tIdx * 3 + row}.1`,
              unit_or_module:
                section === "reform_g6"
                  ? language === "Tamil"
                    ? `அத்தியாவசிய கற்றல் மொடியூல் ${tIdx + 1}.${row} — ${subject}`
                    : `Essential Module ${tIdx + 1}.${row} — ${subject}`
                  : language === "Tamil"
                  ? `அலகு ${tIdx * 3 + row} — ${subject}`
                  : `Unit ${tIdx * 3 + row} — ${subject}`,
              competency_or_outcome:
                language === "Tamil"
                  ? `${grade} ${subject} தேர்ச்சி மட்டம் ${tIdx * 3 + row}.1 — அடிப்படைக் கோட்பாடுகளை ஆராய்தல்`
                  : `${grade} ${subject} Competency ${tIdx * 3 + row}.1 — Core outcomes`,
              periods: perRow,
              teaching_aids:
                language === "Tamil"
                  ? "பாடநூல், செயற்பாட்டு அட்டை, கரும்பலகை"
                  : "Textbook, Activity Cards, Whiteboard",
              remarks: "",
            })),
          };
        });

        setScheme({
          id: `demo-annual-${Date.now()}`,
          language,
          section,
          school_type: schoolType,
          school: school.trim(),
          teacher_name: teacherName.trim(),
          grade,
          subject: subject.trim(),
          weekly_periods: weeklyPeriods,
          annual_periods: annualPeriods,
          plan_mode: planMode,
          price_lkr:
            planMode === "template"
              ? downloadGate.template_price_lkr
              : downloadGate.full_price_lkr,
          download_status: "none",
          calendar_config: { starts, days },
          generated_content: {
            scheme_title:
              language === "Tamil"
                ? `வருடாந்த வேலைத்திட்டம் - ${selectedYear} (${grade} ${subject})`
                : language === "Sinhala"
                ? `වාර්ෂික වැඩ සටහන - ${selectedYear} (${grade} ${subject})`
                : `Annual Scheme of Work - ${selectedYear} (${grade} ${subject})`,
            calendar_label: calLabel,
            section_label:
              section === "primary"
                ? "ஆரம்பப் பிரிவு (Grade 1–5)"
                : section === "reform_g6"
                ? "தரம் 6 – 2027 புதிய கல்விச் சீர்திருத்தம்"
                : "இடைநிலைப் பிரிவு (Grade 6–13)",
            terms,
          },
          created_at: new Date().toISOString(),
        });
        return;
      }

      const supabase = createClient();
      const { data, error: fnErr } = await supabase.functions.invoke(
        "generate-lesson-plan",
        {
          body: {
            mode: "annual_scheme",
            language,
            section,
            plan_mode: planMode,
            school_type: schoolType,
            calendar_label: calLabel,
            calendar_config: { starts, days },
            term_periods: termPeriods,
            school: school.trim(),
            teacher_name: teacherName.trim(),
            grade,
            subject: subject.trim(),
            weekly_periods: weeklyPeriods,
            annual_periods: annualPeriods,
            notes: notes.trim() || undefined,
          },
        }
      );

      if (fnErr) throw new Error(fnErr.message);
      if (data?.error) throw new Error(data.error);
      if (!data?.annual_scheme) {
        throw new Error("No annual scheme returned from server.");
      }
      setScheme(data.annual_scheme as AnnualSchemeRecord);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate annual scheme."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleRequestApproval() {
    if (!scheme) return;
    setRequestingApproval(true);
    try {
      if (!demoMode && isSupabaseConfigured()) {
        const supabase = createClient();
        await supabase
          .from("annual_schemes")
          .update({ download_status: "pending" })
          .eq("id", scheme.id);
      }
      setScheme({ ...scheme, download_status: "pending" });
    } finally {
      setRequestingApproval(false);
    }
  }

  async function handleDownloadPdf() {
    if (!exportRef.current || !scheme) return;
    setDownloadingPdf(true);
    try {
      const html2pdfModule = await import("html2pdf.js");
      const html2pdf = html2pdfModule.default || html2pdfModule;
      const safeName = `AnnualScheme_2027_${scheme.grade.replace(/\s+/g, "_")}.pdf`;
      await html2pdf()
        .set({
          margin: [8, 8, 8, 8],
          filename: safeName,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
          jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
          pagebreak: { mode: ["css", "legacy"] },
        })
        .from(exportRef.current)
        .save();
    } catch {
      window.print();
    } finally {
      setDownloadingPdf(false);
    }
  }

  function handleDownloadWord() {
    if (!exportRef.current || !scheme) return;
    downloadAsWordDocument(
      exportRef.current,
      `AnnualScheme_2027_${scheme.grade.replace(/\s+/g, "_")}`,
      "landscape"
    );
  }

  function handleWhatsApp() {
    if (!scheme) return;
    const text = [
      `*${scheme.generated_content.scheme_title}*`,
      `🏫 ${scheme.school}`,
      `👩‍🏫 ${scheme.teacher_name}`,
      `📚 ${scheme.grade} · ${scheme.subject}`,
      `📅 ${scheme.generated_content.calendar_label}`,
      `🕒 ${scheme.annual_periods} Periods (${scheme.weekly_periods}/week)`,
      `— Generated with SL Lesson Plan Studio`,
    ].join("\n");
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  if (scheme) {
    const nie = NIE_LABELS[scheme.language];
    const fontClass = getLanguageFontClass(scheme.language);
    const canDownload =
      isAdmin ||
      !downloadGate.require_approval ||
      scheme.download_status === "approved";

    return (
      <div className="space-y-5">
        <div className="no-print sticky top-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur px-4 py-3 shadow-md">
          <button
            type="button"
            onClick={() => setScheme(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            New Annual Scheme
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleWhatsApp}
              className="inline-flex items-center gap-1.5 rounded-xl bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              WhatsApp
            </button>

            {canDownload ? (
              <>
                <button
                  type="button"
                  onClick={handleDownloadWord}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-900 hover:bg-blue-100 cursor-pointer"
                >
                  <FileText className="h-4 w-4" />
                  Word
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  Print
                </button>
                <button
                  type="button"
                  disabled={downloadingPdf}
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {downloadingPdf ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  Download PDF
                </button>
              </>
            ) : scheme.download_status === "pending" ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 border border-amber-300 px-3.5 py-2 text-xs font-bold text-amber-900">
                <Clock className="h-4 w-4" />
                Waiting for Admin Approval (Rs. {scheme.price_lkr}/=)
              </span>
            ) : (
              <button
                type="button"
                disabled={requestingApproval}
                onClick={handleRequestApproval}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-bold text-white hover:bg-amber-700 cursor-pointer"
              >
                <Lock className="h-4 w-4" />
                {requestingApproval
                  ? "Requesting..."
                  : `Request Download Approval (Rs. ${scheme.price_lkr}/=)`}
              </button>
            )}
          </div>
        </div>

        <div
          ref={exportRef}
          className={`space-y-8 ${fontClass}`}
          style={{ backgroundColor: "#ffffff", color: "#0f172a" }}
        >
          {(scheme.generated_content?.terms || []).map((termBlock, tIdx) => (
            <article
              key={tIdx}
              className="nie-period-sheet rounded-2xl p-5 sm:p-7 shadow-sm"
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #cbd5e1",
                pageBreakAfter:
                  tIdx < scheme.generated_content.terms.length - 1
                    ? "always"
                    : "auto",
              }}
            >
              <div
                style={{
                  borderBottom: "2px solid #1d4ed8",
                  paddingBottom: "10px",
                  marginBottom: "14px",
                  textAlign: "center",
                }}
              >
                {schoolLogoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={schoolLogoUrl}
                    alt="School crest"
                    style={{
                      height: "48px",
                      width: "auto",
                      margin: "0 auto 6px auto",
                      display: "block",
                      objectFit: "contain",
                    }}
                  />
                )}
                <h1
                  style={{
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#1e3a8a",
                    margin: 0,
                  }}
                >
                  {scheme.generated_content.scheme_title} —{" "}
                  {termBlock.term_label}
                </h1>
                <p
                  style={{
                    fontSize: "11.5px",
                    color: "#475569",
                    margin: "3px 0 0 0",
                  }}
                >
                  {scheme.generated_content.calendar_label} ·{" "}
                  {scheme.generated_content.section_label}
                </p>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                  gap: "6px 14px",
                  padding: "10px 12px",
                  marginBottom: "14px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #94a3b8",
                  borderRadius: "6px",
                  fontSize: "12.5px",
                }}
              >
                <div>
                  <strong>{nie.school}:</strong> {scheme.school}
                </div>
                <div>
                  <strong>{nie.teacher}:</strong> {scheme.teacher_name}
                </div>
                <div>
                  <strong>{nie.grade}:</strong> {scheme.grade}
                </div>
                <div>
                  <strong>{nie.subject}:</strong> {scheme.subject}
                </div>
                <div>
                  <strong>{nie.date}:</strong> {termBlock.start_date} (
                  {termBlock.school_days} days)
                </div>
                <div>
                  <strong>{nie.period}:</strong> {termBlock.allocated_periods}
                </div>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table className="nie-table">
                  <thead>
                    <tr>
                      <th style={{ width: "11%" }}>
                        {scheme.language === "Tamil" ? "வாரம்" : "Weeks"}
                      </th>
                      <th style={{ width: "9%" }}>
                        {scheme.language === "Tamil" ? "குறியீடு" : "Code"}
                      </th>
                      <th style={{ width: "24%" }}>
                        {scheme.section === "reform_g6"
                          ? scheme.language === "Tamil"
                            ? "மொடியூல்"
                            : "Module"
                          : nie.unitTitle}
                      </th>
                      <th style={{ width: "28%" }}>
                        {nie.colCompetency} / {nie.colLearningOutcomes}
                      </th>
                      <th style={{ width: "8%" }}>{nie.period}</th>
                      <th style={{ width: "12%" }}>{nie.colTeachingAids}</th>
                      <th style={{ width: "8%" }}>
                        {scheme.language === "Tamil" ? "குறிப்பு" : "Remarks"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(termBlock.items || []).map((item, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 600 }}>{item.week_range}</td>
                        <td style={{ fontWeight: 700, color: "#1e3a8a" }}>
                          {item.code}
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {scheme.plan_mode === "template"
                            ? ""
                            : item.unit_or_module}
                        </td>
                        <td>
                          {scheme.plan_mode === "template" ? (
                            <div style={{ height: "34px" }} />
                          ) : (
                            item.competency_or_outcome
                          )}
                        </td>
                        <td style={{ textAlign: "center", fontWeight: 700 }}>
                          {item.periods}
                        </td>
                        <td>
                          {scheme.plan_mode === "template"
                            ? ""
                            : item.teaching_aids}
                        </td>
                        <td>{item.remarks || ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: "24px",
                  marginTop: "26px",
                  paddingTop: "10px",
                  fontSize: "11.5px",
                  color: "#334155",
                  textAlign: "center",
                }}
              >
                <div style={{ borderTop: "1px dotted #475569", paddingTop: "5px" }}>
                  {nie.teacherSignature}
                </div>
                <div style={{ borderTop: "1px dotted #475569", paddingTop: "5px" }}>
                  {nie.sectionalHeadSignature}
                </div>
                <div style={{ borderTop: "1px dotted #475569", paddingTop: "5px" }}>
                  {nie.principalSignature}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  const gradeOptions =
    section === "primary"
      ? GRADES.slice(0, 5)
      : section === "reform_g6"
      ? ["Grade 6"]
      : GRADES.slice(5);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
          <CalendarDays className="h-7 w-7 text-blue-700" />
          வருடாந்த வேலைத்திட்டம் – {selectedYear} (Annual Scheme)
        </h1>
        <p className="mt-1 text-sm text-slate-600 font-tamil">
          இலங்கைப் பாடசாலை {selectedYear} நாட்காட்டியின்படி 3 தவணைகளுக்குமான முழு
          வருடாந்த வேலைத்திட்டம் (Primary · Secondary · Grade 6 Reform).
        </p>
      </div>

      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleGenerate} className="space-y-5">
        {/* Section & Language */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            1. பிரிவு & மொழி (Section & Language)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                {
                  id: "secondary" as SchoolSection,
                  icon: GraduationCap,
                  title: "இடைநிலைப் பிரிவு",
                  sub: "Secondary · Grade 6–13",
                },
                {
                  id: "primary" as SchoolSection,
                  icon: Baby,
                  title: "ஆரம்பப் பிரிவு",
                  sub: "Primary · Grade 1–5",
                },
                {
                  id: "reform_g6" as SchoolSection,
                  icon: Layers,
                  title: "தரம் 6 – 2027 சீர்திருத்தம்",
                  sub: "2027 Reform Modules",
                },
              ] as const
            ).map((s) => {
              const Icon = s.icon;
              const active = section === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSectionChange(s.id)}
                  className={`flex flex-col items-start gap-1 rounded-xl border-2 p-3.5 text-left transition cursor-pointer ${
                    active
                      ? "border-blue-700 bg-blue-50 text-blue-950"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-5 w-5 text-blue-700" />
                  <span className="text-sm font-bold font-tamil">{s.title}</span>
                  <span className="text-xs text-slate-500">{s.sub}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {(["Tamil", "Sinhala", "English"] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`rounded-xl border-2 py-2 text-sm font-bold cursor-pointer ${
                  language === lang
                    ? "border-blue-700 bg-blue-700 text-white"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {lang === "Tamil" ? "தமிழ்" : lang === "Sinhala" ? "සිංහල" : "English"}
              </button>
            ))}
          </div>
        </section>

        {/* Multi-Year School Calendar & Periods */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              2. பாடசாலை நாட்காட்டி ({selectedYear}) & பாடவேளைகள்
            </h2>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500">Year:</span>
              {availableYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => handleYearChange(yr)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                    selectedYear === yr
                      ? "bg-blue-700 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {yearCalendars.map((cal) => {
              const active = currentCal.id === cal.id;
              return (
                <button
                  key={cal.id}
                  type="button"
                  onClick={() => handleCalendarSelect(cal)}
                  className={`rounded-xl border-2 p-3.5 text-left transition cursor-pointer ${
                    active
                      ? "border-blue-700 bg-blue-50 text-blue-950"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <div className="text-sm font-bold font-tamil">
                    {language === "Tamil"
                      ? cal.labelTa
                      : language === "Sinhala"
                      ? cal.labelSi
                      : cal.labelEn}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    நாட்கள்: {cal.days.join(" + ")} ={" "}
                    {cal.days[0] + cal.days[1] + cal.days[2]} · ஆரம்பம்:{" "}
                    {cal.starts.join(" / ")}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Weekly Periods (வாரத்துக்குப் பாடவேளைகள்) *
              </label>
              <input
                type="number"
                min={1}
                max={20}
                required
                value={weeklyPeriods}
                onChange={(e) => handleWeeklyChange(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Annual Total Periods (வருடாந்த மொத்தம்) *
              </label>
              <input
                type="number"
                min={10}
                max={999}
                required
                value={annualPeriods}
                onChange={(e) =>
                  setAnnualPeriods(Math.max(10, Number(e.target.value) || 30))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          {/* Automatic Term 1 / 2 / 3 Split Preview */}
          <div className="grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-center"
              >
                <div className="text-xs font-semibold text-blue-900">
                  Term {i + 1} ({days[i]} days)
                </div>
                <div className="text-xl font-extrabold text-blue-800 mt-0.5">
                  {termPeriods[i]}
                </div>
                <div className="text-[11px] text-slate-500">{starts[i]}</div>
              </div>
            ))}
          </div>

          <details className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <summary className="cursor-pointer text-xs font-bold text-slate-700">
              Custom 2027 Term Start Dates & School Days ({totalDays} total days)
            </summary>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    Term {i + 1} Start & Days
                  </label>
                  <input
                    type="date"
                    value={starts[i]}
                    onChange={(e) => {
                      const next = [...starts] as [string, string, string];
                      next[i] = e.target.value;
                      setStarts(next);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={days[i]}
                    onChange={(e) => {
                      const next = [...days] as [number, number, number];
                      next[i] = Math.max(1, Number(e.target.value) || 50);
                      setDays(next);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </details>
        </section>

        {/* Class Details + Template / Full Mode */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            3. பாடசாலை விவரம் & வடிவம் (Details & Plan Mode)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                School Name *
              </label>
              <input
                type="text"
                required
                value={school}
                onChange={(e) => setSchool(e.target.value)}
                placeholder="e.g. J/Hindu College"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Teacher Name *
              </label>
              <input
                type="text"
                required
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder="e.g. Mrs. K. Selvarajah"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Grade *
              </label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
              >
                {gradeOptions.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Subject *
              </label>
              <input
                type="text"
                list="annual-subjects"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
              />
              <datalist id="annual-subjects">
                {COMMON_SUBJECTS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Template Only vs Full Filled Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => setPlanMode("full")}
              className={`rounded-xl border-2 p-4 text-left transition cursor-pointer ${
                planMode === "full"
                  ? "border-blue-700 bg-blue-50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 font-tamil flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-blue-700" />
                  முழுமையாக நிரப்பப்பட்டது
                </span>
                {downloadGate.require_approval && (
                  <span className="text-xs font-extrabold text-red-700">
                    Rs. {downloadGate.full_price_lkr}/=
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Complete AI-filled 3-term Annual Scheme with units, competencies
                & teaching aids.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPlanMode("template")}
              className={`rounded-xl border-2 p-4 text-left transition cursor-pointer ${
                planMode === "template"
                  ? "border-blue-700 bg-blue-50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 font-tamil">
                  📝 டெம்ப்ளேட் மட்டும் (Template)
                </span>
                {downloadGate.require_approval && (
                  <span className="text-xs font-extrabold text-red-700">
                    Rs. {downloadGate.template_price_lkr}/=
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Structured A4 scheme table with dates, periods & blank spaces for
                handwriting.
              </p>
            </button>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Syllabus / Teacher Guide Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Include all 12 competencies from the NIE Teacher's Guide..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-2xl bg-blue-700 px-7 py-3.5 text-base font-bold text-white shadow-md hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Generating 2027 Annual Scheme...
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5 text-amber-300" />
                வருடாந்த வேலைத்திட்டத்தை உருவாக்கு
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
