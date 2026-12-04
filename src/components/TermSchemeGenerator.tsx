"use client";

import { useRef, useState } from "react";
import {
  CalendarRange,
  Sparkles,
  Download,
  FileText,
  Printer,
  Share2,
  Loader2,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";
import {
  COMMON_SUBJECTS,
  GRADES,
  TERMS,
  NIE_LABELS,
  getLanguageFontClass,
} from "@/lib/i18n";
import {
  downloadAsWordDocument,
  shareTermSchemeViaWhatsApp,
} from "@/lib/export-helpers";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  LessonLanguage,
  SchoolTerm,
  TermSchemeRecord,
} from "@/types/lesson-plan";

interface TermSchemeGeneratorProps {
  defaultSchool?: string;
  defaultTeacher?: string;
  defaultLanguage?: LessonLanguage;
  schoolLogoUrl?: string | null;
  demoMode: boolean;
}

const TERM_TABLE_HEADERS: Record<
  LessonLanguage,
  {
    title: string;
    subtitle: string;
    colWeek: string;
    colUnit: string;
    colCompetency: string;
    colPeriods: string;
    colAids: string;
    colRemarks: string;
  }
> = {
  Tamil: {
    title: "தவணைத் திட்டம் (Term Scheme of Work)",
    subtitle: "இலங்கைப் பாடசாலைகள் — தேசிய கல்வி நிறுவக (NIE) தவணைப் பாடத்திட்ட அட்டவணை",
    colWeek: "வாரம்",
    colUnit: "அலகு / பாடத் தலைப்பு",
    colCompetency: "தேர்ச்சி & தேர்ச்சி மட்டம்",
    colPeriods: "பாடவேளை",
    colAids: "கற்றல்-கற்பித்தல் துணைச்சாதனங்கள்",
    colRemarks: "குறிப்பு / பூர்த்தி",
  },
  Sinhala: {
    title: "වාර සටහන (Term Scheme of Work)",
    subtitle: "ශ්‍රී ලංකා පාසල් — ජාතික අධ්‍යාපන ආයතනය (NIE) වාර සැලැස්ම",
    colWeek: "සතිය",
    colUnit: "ඒකකය / පාඩම",
    colCompetency: "නිපුණතාව සහ මට්ටම",
    colPeriods: "කාලච්ඡේද",
    colAids: "ඉගෙනුම් ආධාරක",
    colRemarks: "සටහන්",
  },
  English: {
    title: "TERM SCHEME OF WORK",
    subtitle: "Sri Lankan School Curriculum — Official NIE Weekly Term Plan",
    colWeek: "Week",
    colUnit: "Unit / Lesson Topic",
    colCompetency: "Competency & Level",
    colPeriods: "Periods",
    colAids: "Teaching Aids",
    colRemarks: "Remarks",
  },
};

export function TermSchemeGenerator({
  defaultSchool = "",
  defaultTeacher = "",
  defaultLanguage = "Tamil",
  schoolLogoUrl,
  demoMode,
}: TermSchemeGeneratorProps) {
  const exportRef = useRef<HTMLDivElement>(null);
  const [language, setLanguage] = useState<LessonLanguage>(defaultLanguage);
  const [school, setSchool] = useState(defaultSchool);
  const [teacherName, setTeacherName] = useState(defaultTeacher);
  const [grade, setGrade] = useState("Grade 10");
  const [subject, setSubject] = useState("Science");
  const [term, setTerm] = useState<SchoolTerm>("Term 1");
  const [totalWeeks, setTotalWeeks] = useState(12);
  const [periodsPerWeek, setPeriodsPerWeek] = useState(5);
  const [notes, setNotes] = useState("");

  const [generating, setGenerating] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scheme, setScheme] = useState<TermSchemeRecord | null>(null);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGenerating(true);

    try {
      if (demoMode || !isSupabaseConfigured()) {
        await new Promise((r) => setTimeout(r, 600));
        const weeks = Array.from({ length: totalWeeks }, (_, i) => ({
          week_number: i + 1,
          unit_topic:
            language === "Tamil"
              ? i === totalWeeks - 1
                ? "தவணை மீட்டல் மற்றும் தவணைப் பரீட்சை"
                : `அலகு ${Math.floor(i / 2) + 1} — ${subject} (பகுதி ${(i % 2) + 1})`
              : language === "Sinhala"
              ? i === totalWeeks - 1
                ? "වාර පුනරීක්ෂණය සහ වාර පරීක්ෂණය"
                : `ඒකකය ${Math.floor(i / 2) + 1} — ${subject} (කොටස ${(i % 2) + 1})`
              : i === totalWeeks - 1
              ? "Term Revision & End of Term Assessment"
              : `Unit ${Math.floor(i / 2) + 1} — ${subject} (Part ${(i % 2) + 1})`,
          competency:
            language === "Tamil"
              ? `தேர்ச்சி ${Math.floor(i / 2) + 1}.0`
              : language === "Sinhala"
              ? `නිපුණතාව ${Math.floor(i / 2) + 1}.0`
              : `Competency ${Math.floor(i / 2) + 1}.0`,
          competency_level:
            language === "Tamil"
              ? `தேர்ச்சி மட்டம் ${Math.floor(i / 2) + 1}.${(i % 2) + 1}`
              : language === "Sinhala"
              ? `නිපුණතා මට්ටම ${Math.floor(i / 2) + 1}.${(i % 2) + 1}`
              : `Competency Level ${Math.floor(i / 2) + 1}.${(i % 2) + 1}`,
          periods: periodsPerWeek,
          teaching_aids:
            language === "Tamil"
              ? "பாடநூல், செயற்பாட்டு அட்டை, கரும்பலகை"
              : language === "Sinhala"
              ? "පෙළපොත, ක්‍රියාකාරකම් පත්‍රිකා, කළු ලෑල්ල"
              : "Textbook, Activity Cards, Whiteboard",
          remarks: "",
        }));

        setScheme({
          id: `demo-scheme-${Date.now()}`,
          language,
          school: school.trim(),
          teacher_name: teacherName.trim(),
          grade,
          subject: subject.trim(),
          term,
          total_weeks: totalWeeks,
          periods_per_week: periodsPerWeek,
          notes: notes.trim() || null,
          generated_content: {
            scheme_title: `${grade} ${subject} — ${term}`,
            weeks,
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
            mode: "term_scheme",
            language,
            school: school.trim(),
            teacher_name: teacherName.trim(),
            grade,
            subject: subject.trim(),
            term,
            total_weeks: totalWeeks,
            periods_per_week: periodsPerWeek,
            notes: notes.trim() || undefined,
          },
        }
      );

      if (fnErr) throw new Error(fnErr.message);
      if (data?.error) throw new Error(data.error);
      if (!data?.term_scheme) {
        throw new Error("No term scheme returned from server.");
      }

      setScheme(data.term_scheme as TermSchemeRecord);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate term scheme."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleDownloadPdf() {
    if (!exportRef.current || !scheme) return;
    setDownloadingPdf(true);
    try {
      const html2pdfModule = await import("html2pdf.js");
      const html2pdf = html2pdfModule.default || html2pdfModule;
      const safeName = `TermScheme_${scheme.grade.replace(/\s+/g, "_")}_${scheme.term.replace(/\s+/g, "")}.pdf`;

      await html2pdf()
        .set({
          margin: [8, 8, 8, 8],
          filename: safeName,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
          jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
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
    const base = `TermScheme_${scheme.grade.replace(/\s+/g, "_")}_${scheme.term.replace(/\s+/g, "")}`;
    downloadAsWordDocument(exportRef.current, base, "landscape");
  }

  if (scheme) {
    const tHeaders = TERM_TABLE_HEADERS[scheme.language];
    const nie = NIE_LABELS[scheme.language];
    const fontClass = getLanguageFontClass(scheme.language);

    return (
      <div className="space-y-5">
        <div className="no-print sticky top-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur px-4 py-3 shadow-md">
          <button
            type="button"
            onClick={() => setScheme(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            New Term Plan
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => shareTermSchemeViaWhatsApp(scheme)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-green-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-green-700 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={handleDownloadWord}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-sm font-semibold text-blue-900 hover:bg-blue-100 cursor-pointer"
            >
              <FileText className="h-4 w-4" />
              Word (.doc)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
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
          </div>
        </div>

        <div
          ref={exportRef}
          className={fontClass}
          style={{ backgroundColor: "#ffffff", color: "#0f172a" }}
        >
          <article
            className="nie-period-sheet rounded-2xl p-5 sm:p-7 shadow-sm"
            style={{ backgroundColor: "#ffffff", border: "1px solid #cbd5e1" }}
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
                    height: "52px",
                    width: "auto",
                    margin: "0 auto 6px auto",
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
                {tHeaders.title}
              </h1>
              <p
                style={{
                  fontSize: "11.5px",
                  color: "#475569",
                  margin: "3px 0 0 0",
                }}
              >
                {tHeaders.subtitle}
              </p>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "8px 14px",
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
                <strong>{nie.term}:</strong> {nie.terms[scheme.term]}
              </div>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table className="nie-table">
                <thead>
                  <tr>
                    <th style={{ width: "8%" }}>{tHeaders.colWeek}</th>
                    <th style={{ width: "26%" }}>{tHeaders.colUnit}</th>
                    <th style={{ width: "28%" }}>{tHeaders.colCompetency}</th>
                    <th style={{ width: "9%" }}>{tHeaders.colPeriods}</th>
                    <th style={{ width: "18%" }}>{tHeaders.colAids}</th>
                    <th style={{ width: "11%" }}>{tHeaders.colRemarks}</th>
                  </tr>
                </thead>
                <tbody>
                  {(scheme.generated_content?.weeks || []).map((w, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 700, textAlign: "center" }}>
                        {w.week_number}
                      </td>
                      <td style={{ fontWeight: 600 }}>{w.unit_topic}</td>
                      <td>
                        <div>{w.competency}</div>
                        <div style={{ fontSize: "11.5px", color: "#475569", marginTop: "2px" }}>
                          {w.competency_level}
                        </div>
                      </td>
                      <td style={{ textAlign: "center" }}>{w.periods}</td>
                      <td>{w.teaching_aids}</td>
                      <td>{w.remarks || ""}</td>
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
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
          <CalendarRange className="h-7 w-7 text-blue-700" />
          12-Week Term Scheme of Work
        </h1>
        <p className="mt-1 text-sm text-slate-600 font-tamil">
          தவணைத் திட்டம் · වාර සටහන — Generate your full NIE weekly term plan
          and export to PDF or Word.
        </p>
      </div>

      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5"
      >
        <div className="grid grid-cols-3 gap-2.5">
          {(["Tamil", "Sinhala", "English"] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLanguage(lang)}
              className={`rounded-xl border-2 py-2.5 text-sm font-bold cursor-pointer ${
                language === lang
                  ? "border-blue-700 bg-blue-50 text-blue-900"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {lang === "Tamil" ? "தமிழ்" : lang === "Sinhala" ? "සිංහල" : "English"}
            </button>
          ))}
        </div>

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
              {GRADES.map((g) => (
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
              list="term-subjects"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
            />
            <datalist id="term-subjects">
              {COMMON_SUBJECTS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Term *
            </label>
            <select
              value={term}
              onChange={(e) => setTerm(e.target.value as SchoolTerm)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
            >
              {TERMS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Total Weeks
              </label>
              <input
                type="number"
                min={4}
                max={16}
                value={totalWeeks}
                onChange={(e) => setTotalWeeks(Number(e.target.value) || 12)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Periods / Week
              </label>
              <input
                type="number"
                min={1}
                max={15}
                value={periodsPerWeek}
                onChange={(e) => setPeriodsPerWeek(Number(e.target.value) || 5)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">
            Units / Syllabus Notes (Optional)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Cover Units 1 to 4 from the Grade 10 NIE Syllabus..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-2xl bg-blue-700 px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating {totalWeeks}-Week Term Plan...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-amber-300" />
                Generate Term Scheme of Work
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
