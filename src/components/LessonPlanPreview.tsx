"use client";

import { useRef, useState } from "react";
import {
  Download,
  Printer,
  Pencil,
  Check,
  Save,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  ClipboardList,
  NotebookPen,
  FileText,
  Share2,
  FileQuestion,
  Sparkles,
  Eye,
  EyeOff,
  Lock,
  Clock,
} from "lucide-react";
import { getLanguageFontClass, NIE_LABELS } from "@/lib/i18n";
import {
  buildDemoWorksheet,
  downloadAsWordDocument,
  shareLessonPlanViaWhatsApp,
} from "@/lib/export-helpers";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  DownloadGateSettings,
  LessonPlanRecord,
  PeriodPlan,
  TeachingLearningProcess,
  WorksheetContent,
} from "@/types/lesson-plan";

interface LessonPlanPreviewProps {
  plan: LessonPlanRecord;
  onUpdatePlan: (updated: LessonPlanRecord) => Promise<void>;
  onBack: () => void;
  saving?: boolean;
  schoolLogoUrl?: string | null;
  demoMode?: boolean;
  isAdmin?: boolean;
  downloadGate?: DownloadGateSettings;
}

const FIVE_E_KEYS: Array<keyof TeachingLearningProcess> = [
  "engagement",
  "exploration",
  "explanation",
  "elaboration",
  "evaluation",
];

export function LessonPlanPreview({
  plan,
  onUpdatePlan,
  onBack,
  saving = false,
  schoolLogoUrl = null,
  demoMode = false,
  isAdmin = false,
  downloadGate = {
    require_approval: false,
    template_price_lkr: 500,
    full_price_lkr: 1000,
  },
}: LessonPlanPreviewProps) {
  const exportRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<LessonPlanRecord>(plan);
  const [docView, setDocView] = useState<
    "lesson_plan" | "notes_of_lesson" | "worksheet"
  >("lesson_plan");
  const [editMode, setEditMode] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [generatingWorksheet, setGeneratingWorksheet] = useState(false);
  const [showMarkingScheme, setShowMarkingScheme] = useState(true);
  const [worksheetError, setWorksheetError] = useState<string | null>(null);
  const [requestingApproval, setRequestingApproval] = useState(false);

  const canDownload =
    isAdmin ||
    !downloadGate.require_approval ||
    draft.download_status === "approved";

  async function handleRequestApproval() {
    setRequestingApproval(true);
    try {
      if (!demoMode && isSupabaseConfigured()) {
        const supabase = createClient();
        await supabase
          .from("lesson_plans")
          .update({ download_status: "pending" })
          .eq("id", draft.id);
      }
      const next: LessonPlanRecord = { ...draft, download_status: "pending" };
      setDraft(next);
      await onUpdatePlan(next);
    } finally {
      setRequestingApproval(false);
    }
  }

  const labels = NIE_LABELS[draft.language] || NIE_LABELS.English;
  const fontClass = getLanguageFontClass(draft.language);

  function updatePeriod(
    periodIdx: number,
    updater: (period: PeriodPlan) => PeriodPlan
  ) {
    setDraft((prev) => {
      const nextPeriods = prev.generated_content.periods.map((p, idx) =>
        idx === periodIdx ? updater(p) : p
      );
      return {
        ...prev,
        generated_content: {
          ...prev.generated_content,
          periods: nextPeriods,
        },
      };
    });
  }

  async function handleSaveEdits() {
    await onUpdatePlan(draft);
    setEditMode(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  }

  async function handleDownloadPdf() {
    if (!exportRef.current) return;
    // Exit edit mode first so textareas render as clean static text
    if (editMode) {
      setEditMode(false);
      await new Promise((r) => setTimeout(r, 80));
    }

    setDownloadingPdf(true);
    try {
      const html2pdfModule = await import("html2pdf.js");
      const html2pdf = html2pdfModule.default || html2pdfModule;

      const safeSubject = draft.subject
        .replace(/[^a-zA-Z0-9\u0B80-\u0BFF\u0D80-\u0DFF]+/g, "_")
        .slice(0, 30);
      const safeGrade = draft.grade.replace(/\s+/g, "_");
      const prefix =
        docView === "notes_of_lesson"
          ? "NotesOfLesson"
          : docView === "worksheet"
          ? "Worksheet"
          : "LessonPlan";
      const filename = `${prefix}_${safeGrade}_${safeSubject}_${draft.term.replace(
        /\s+/g,
        ""
      )}.pdf`;

      await html2pdf()
        .set({
          margin: [8, 8, 8, 8],
          filename,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
            logging: false,
          },
          jsPDF: {
            unit: "mm",
            format: "a4",
            orientation:
              docView === "lesson_plan" ? "landscape" : "portrait",
          },
          pagebreak: { mode: ["css", "legacy"] },
        })
        .from(exportRef.current)
        .save();
    } catch (err) {
      console.error("PDF export failed:", err);
      // Graceful fallback to browser print dialog
      window.print();
    } finally {
      setDownloadingPdf(false);
    }
  }

  function handleDownloadWord() {
    if (!exportRef.current) return;
    const safeSubject = draft.subject
      .replace(/[^a-zA-Z0-9\u0B80-\u0BFF\u0D80-\u0DFF]+/g, "_")
      .slice(0, 30);
    const safeGrade = draft.grade.replace(/\s+/g, "_");
    const prefix =
      docView === "notes_of_lesson"
        ? "NotesOfLesson"
        : docView === "worksheet"
        ? "Worksheet"
        : "LessonPlan";
    downloadAsWordDocument(
      exportRef.current,
      `${prefix}_${safeGrade}_${safeSubject}`,
      docView === "lesson_plan" ? "landscape" : "portrait"
    );
  }

  async function handleGenerateWorksheet() {
    setWorksheetError(null);
    setGeneratingWorksheet(true);
    try {
      let ws: WorksheetContent;
      if (demoMode || !isSupabaseConfigured()) {
        await new Promise((r) => setTimeout(r, 500));
        ws = buildDemoWorksheet(draft);
      } else {
        const supabase = createClient();
        const contextSummary = (draft.generated_content?.periods || [])
          .map(
            (p) =>
              `Subtopic: ${p.lesson_subtopic}; Competency: ${p.competency}; Outcomes: ${(p.learning_outcomes || []).join("; ")}`
          )
          .join("\n");

        const { data, error: fnErr } = await supabase.functions.invoke(
          "generate-lesson-plan",
          {
            body: {
              mode: "worksheet",
              language: draft.language,
              school: draft.school,
              teacher_name: draft.teacher_name,
              grade: draft.grade,
              subject: draft.subject,
              term: draft.term,
              lesson_context: contextSummary,
              notes: draft.notes || undefined,
            },
          }
        );

        if (fnErr) throw new Error(fnErr.message);
        if (data?.error) throw new Error(data.error);
        ws = data.worksheet as WorksheetContent;
      }

      const updated: LessonPlanRecord = {
        ...draft,
        generated_content: {
          ...draft.generated_content,
          worksheet: ws,
        },
      };
      setDraft(updated);
      await onUpdatePlan(updated);
    } catch (err) {
      setWorksheetError(
        err instanceof Error ? err.message : "Could not generate worksheet."
      );
    } finally {
      setGeneratingWorksheet(false);
    }
  }

  function handlePrint() {
    if (editMode) {
      setEditMode(false);
      setTimeout(() => window.print(), 100);
    } else {
      window.print();
    }
  }

  return (
    <div className="space-y-5">
      {/* Action Toolbar (Hidden when printing) */}
      <div className="no-print sticky top-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur px-4 py-3 shadow-md">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="hidden sm:block">
            <p className="text-sm font-bold text-slate-900">
              {draft.grade} · {draft.subject}
            </p>
            <p className="text-xs text-slate-500">
              {draft.language} · {draft.total_periods} Period
              {draft.total_periods > 1 ? "s" : ""} · {draft.term}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1.5 rounded-lg">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved
            </span>
          )}

          {editMode ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveEdits}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60 transition cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Changes
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setEditMode(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
            >
              <Pencil className="h-4 w-4" />
              Edit Inline
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              shareLessonPlanViaWhatsApp(
                draft,
                docView === "notes_of_lesson"
                  ? labels.notesOfLesson.documentTitle
                  : labels.documentTitle
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700 transition cursor-pointer"
            title="Share via WhatsApp"
          >
            <Share2 className="h-4 w-4" />
            <span className="hidden md:inline">WhatsApp</span>
          </button>

          {canDownload ? (
            <>
              <button
                type="button"
                onClick={handleDownloadWord}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-900 hover:bg-blue-100 transition cursor-pointer"
                title="Download Microsoft Word (.doc)"
              >
                <FileText className="h-4 w-4" />
                <span className="hidden sm:inline">Word</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                Print
              </button>

              <button
                type="button"
                disabled={downloadingPdf}
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60 transition cursor-pointer"
              >
                {downloadingPdf ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Exporting PDF...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    {docView === "notes_of_lesson"
                      ? "Download Notes PDF"
                      : docView === "worksheet"
                      ? "Download Worksheet PDF"
                      : "Download PDF"}
                  </>
                )}
              </button>
            </>
          ) : draft.download_status === "pending" ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 border border-amber-300 px-3.5 py-2 text-xs font-bold text-amber-900">
              <Clock className="h-4 w-4" />
              Approval Pending (Rs.{" "}
              {draft.price_lkr ||
                (draft.plan_mode === "template"
                  ? downloadGate.template_price_lkr
                  : downloadGate.full_price_lkr)}
              /=)
            </span>
          ) : (
            <button
              type="button"
              disabled={requestingApproval}
              onClick={handleRequestApproval}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60 transition cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              {requestingApproval
                ? "Requesting..."
                : `Request Download (Rs. ${
                    draft.price_lkr ||
                    (draft.plan_mode === "template"
                      ? downloadGate.template_price_lkr
                      : downloadGate.full_price_lkr)
                  }/=)`}
            </button>
          )}
        </div>
      </div>

      {/* Document Format Switcher: 5E Lesson Plan | Daily Notes of Lesson | Student Worksheet */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDocView("lesson_plan")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${fontClass} ${
              docView === "lesson_plan"
                ? "bg-blue-700 text-white shadow-sm"
                : "bg-white text-blue-900 border border-blue-200 hover:bg-blue-100/60"
            }`}
          >
            <ClipboardList className="h-4 w-4 shrink-0" />
            <span>{labels.notesOfLesson.planTabLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => setDocView("notes_of_lesson")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${fontClass} ${
              docView === "notes_of_lesson"
                ? "bg-blue-700 text-white shadow-sm"
                : "bg-white text-blue-900 border border-blue-200 hover:bg-blue-100/60"
            }`}
          >
            <NotebookPen className="h-4 w-4 shrink-0" />
            <span>{labels.notesOfLesson.tabLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => setDocView("worksheet")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${fontClass} ${
              docView === "worksheet"
                ? "bg-blue-700 text-white shadow-sm"
                : "bg-white text-blue-900 border border-blue-200 hover:bg-blue-100/60"
            }`}
          >
            <FileQuestion className="h-4 w-4 shrink-0" />
            <span>
              {draft.language === "Tamil"
                ? "பயிற்சித் தாள் (Worksheet)"
                : draft.language === "Sinhala"
                ? "වැඩ පත්‍රිකාව (Worksheet)"
                : "Student Worksheet"}
            </span>
          </button>
        </div>
        <span className="text-xs font-medium text-blue-900/80 px-2">
          {docView === "notes_of_lesson"
            ? "A4 Portrait · Daily Classroom Register"
            : docView === "worksheet"
            ? "A4 Portrait · Student Quiz & Marking Scheme"
            : "A4 Landscape · Official NIE 5E Format"}
        </span>
      </div>

      {editMode && (
        <div className="no-print flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <span>
            <strong>Inline Edit Mode Active:</strong> Click any field inside the
            official table below to customize wording before exporting to PDF.
          </span>
          <button
            type="button"
            onClick={handleSaveEdits}
            className="inline-flex items-center gap-1 font-bold text-amber-900 underline cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            Done
          </button>
        </div>
      )}

      {/* Printable & PDF Export Root — uses explicit hex colors so html2canvas never hits oklch() */}
      <div
        ref={exportRef}
        id="nie-pdf-export-root"
        className={`space-y-8 ${fontClass}`}
        style={{ backgroundColor: "#ffffff", color: "#0f172a" }}
      >
        {docView === "worksheet" ? (
          /* ================= STUDENT WORKSHEET & QUIZ GENERATOR ================= */
          <article
            className="nie-period-sheet rounded-2xl p-5 sm:p-7 shadow-sm"
            style={{ backgroundColor: "#ffffff", border: "1px solid #cbd5e1" }}
          >
            {!draft.generated_content?.worksheet ? (
              <div className="no-print py-12 text-center space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                  <FileQuestion className="h-7 w-7" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {draft.language === "Tamil"
                    ? "மாணவர் பயிற்சித் தாள் & விடைத்தாள் உருவாக்குக"
                    : draft.language === "Sinhala"
                    ? "ශිෂ්‍ය වැඩ පත්‍රිකාව සහ ලකුණු සම්මුතිය සාදන්න"
                    : "Generate Student Assessment Worksheet & Marking Scheme"}
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Creates 5 MCQs + 3 Structured Questions + Full Marking Scheme
                  grounded directly in this lesson plan.
                </p>
                {worksheetError && (
                  <p className="text-xs font-semibold text-red-600">
                    {worksheetError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={generatingWorksheet}
                  onClick={handleGenerateWorksheet}
                  className="inline-flex items-center gap-2 rounded-2xl bg-blue-700 px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {generatingWorksheet ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating Worksheet...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 text-amber-300" />
                      Generate AI Worksheet
                    </>
                  )}
                </button>
              </div>
            ) : (
              <>
                <div className="no-print flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowMarkingScheme((s) => !s)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100 cursor-pointer"
                  >
                    {showMarkingScheme ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Hide Marking Scheme (For Student Printout)
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Show Marking Scheme (Teacher Copy)
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={generatingWorksheet}
                    onClick={handleGenerateWorksheet}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                    Regenerate Worksheet
                  </button>
                </div>

                {/* Official Worksheet Header */}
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
                  <div
                    style={{
                      fontSize: "14px",
                      fontWeight: 700,
                      color: "#334155",
                    }}
                  >
                    {draft.school}
                  </div>
                  <h1
                    style={{
                      fontSize: "17px",
                      fontWeight: 800,
                      color: "#1e3a8a",
                      margin: "2px 0",
                    }}
                  >
                    {draft.generated_content.worksheet.title}
                  </h1>
                  <p
                    style={{
                      fontSize: "12px",
                      color: "#475569",
                      margin: 0,
                    }}
                  >
                    {draft.grade} · {draft.subject} ·{" "}
                    {labels.terms[draft.term]} · Total Marks:{" "}
                    {draft.generated_content.worksheet.total_marks}
                  </p>
                </div>

                {/* Student Name / Date Strip */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "2fr 1fr",
                    gap: "12px",
                    padding: "8px 12px",
                    marginBottom: "12px",
                    border: "1px solid #94a3b8",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                  }}
                >
                  <div>
                    <strong>
                      {draft.language === "Tamil"
                        ? "மாணவர் பெயர்:"
                        : draft.language === "Sinhala"
                        ? "ශිෂ්‍යයාගේ නම:"
                        : "Student Name:"}
                    </strong>{" "}
                    ______________________________________
                  </div>
                  <div>
                    <strong>{labels.date}:</strong> ___________________
                  </div>
                </div>

                <p
                  style={{
                    fontSize: "12.5px",
                    fontStyle: "italic",
                    color: "#334155",
                    marginBottom: "14px",
                  }}
                >
                  {draft.generated_content.worksheet.instructions}
                </p>

                {/* Part I: MCQs */}
                <h2
                  style={{
                    fontSize: "14px",
                    fontWeight: 800,
                    color: "#1e3a8a",
                    marginBottom: "8px",
                  }}
                >
                  {draft.language === "Tamil"
                    ? "பகுதி I — பல்தேர்வு வினாக்கள்"
                    : draft.language === "Sinhala"
                    ? "I කොටස — බහුවරණ ප්‍රශ්න"
                    : "Part I — Multiple Choice Questions"}
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "18px" }}>
                  {(draft.generated_content.worksheet.mcqs || []).map(
                    (mcq, idx) => (
                      <div key={idx} style={{ fontSize: "13px" }}>
                        <div style={{ fontWeight: 600 }}>
                          {idx + 1}. {mcq.question}
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(2, 1fr)",
                            gap: "4px 16px",
                            paddingLeft: "18px",
                            marginTop: "4px",
                          }}
                        >
                          {(mcq.options || []).map((opt, oIdx) => (
                            <div key={oIdx}>
                              ({String.fromCharCode(65 + oIdx)}) {opt}
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  )}
                </div>

                {/* Part II: Structured Questions */}
                <h2
                  style={{
                    fontSize: "14px",
                    fontWeight: 800,
                    color: "#1e3a8a",
                    marginBottom: "8px",
                  }}
                >
                  {draft.language === "Tamil"
                    ? "பகுதி II — கட்டமைப்பு வினாக்கள்"
                    : draft.language === "Sinhala"
                    ? "II කොටස — ව්‍යුහගත ප්‍රශ්න"
                    : "Part II — Structured Questions"}
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  {(
                    draft.generated_content.worksheet.structured_questions || []
                  ).map((sq, idx) => (
                    <div key={idx} style={{ fontSize: "13px" }}>
                      <div style={{ fontWeight: 600 }}>
                        {idx + 1}. {sq.question}{" "}
                        <span style={{ color: "#475569", fontWeight: 500 }}>
                          ({sq.marks} marks)
                        </span>
                      </div>
                      <div
                        style={{
                          marginTop: "8px",
                          borderBottom: "1px dotted #94a3b8",
                          height: "20px",
                        }}
                      />
                      <div
                        style={{
                          marginTop: "8px",
                          borderBottom: "1px dotted #94a3b8",
                          height: "20px",
                        }}
                      />
                    </div>
                  ))}
                </div>

                {/* Teacher's Marking Scheme (Toggleable) */}
                {showMarkingScheme && (
                  <div
                    style={{
                      marginTop: "24px",
                      padding: "12px",
                      backgroundColor: "#eff6ff",
                      border: "1px solid #93c5fd",
                      borderRadius: "6px",
                      fontSize: "12.5px",
                    }}
                  >
                    <h3
                      style={{
                        fontSize: "13.5px",
                        fontWeight: 800,
                        color: "#1e3a8a",
                        margin: "0 0 8px 0",
                      }}
                    >
                      {draft.language === "Tamil"
                        ? "ஆசிரியர் விடைத்தாள் (Marking Scheme)"
                        : draft.language === "Sinhala"
                        ? "ගුරු ලකුණු සම්මුතිය (Marking Scheme)"
                        : "Teacher's Marking Scheme"}
                    </h3>
                    <div style={{ marginBottom: "8px" }}>
                      <strong>Part I:</strong>{" "}
                      {(draft.generated_content.worksheet.mcqs || [])
                        .map((m, i) => `${i + 1}. ${m.correct_answer}`)
                        .join("  |  ")}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      {(
                        draft.generated_content.worksheet
                          .structured_questions || []
                      ).map((sq, i) => (
                        <div key={i}>
                          <strong>Q{i + 1}:</strong> {sq.model_answer}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </article>
        ) : docView === "notes_of_lesson" ? (
          /* ================= DAILY NOTES OF LESSON (பாடக்குறிப்பு / දෛනික පාඩම් සටහන) ================= */
          <article
            className="nie-period-sheet rounded-2xl p-5 sm:p-7 shadow-sm"
            style={{
              backgroundColor: "#ffffff",
              border: "1px solid #cbd5e1",
            }}
          >
            {/* Header */}
            <div
              style={{
                borderBottom: "2px solid #1d4ed8",
                paddingBottom: "10px",
                marginBottom: "14px",
                textAlign: "center",
              }}
            >
              <h1
                style={{
                  fontSize: "18px",
                  fontWeight: 800,
                  color: "#1e3a8a",
                  margin: 0,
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
                {labels.notesOfLesson.documentTitle}
              </h1>
              <p
                style={{
                  fontSize: "11.5px",
                  color: "#475569",
                  margin: "3px 0 0 0",
                }}
              >
                {labels.notesOfLesson.subtitle}
              </p>
            </div>

            {/* Metadata Header Block */}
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
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.school}:{" "}
                </span>
                <span>{draft.school}</span>
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.teacher}:{" "}
                </span>
                <span>{draft.teacher_name}</span>
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.grade}:{" "}
                </span>
                <span>{draft.grade}</span>
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.subject}:{" "}
                </span>
                <span>{draft.subject}</span>
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.term}:{" "}
                </span>
                <span>{labels.terms[draft.term] || draft.term}</span>
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.unitTitle}:{" "}
                </span>
                <span>{draft.generated_content?.unit_title}</span>
              </div>
            </div>

            {/* Compact Daily Notes of Lesson Register Table */}
            <div style={{ overflowX: "auto" }}>
              <table className="nie-table">
                <thead>
                  <tr>
                    <th style={{ width: "13%" }}>
                      {labels.notesOfLesson.colDatePeriod}
                    </th>
                    <th style={{ width: "20%" }}>
                      {labels.notesOfLesson.colTopicCompetency}
                    </th>
                    <th style={{ width: "33%" }}>
                      {labels.notesOfLesson.colTeachingSummary}
                    </th>
                    <th style={{ width: "20%" }}>
                      {labels.notesOfLesson.colAidsAssessment}
                    </th>
                    <th style={{ width: "14%" }}>
                      {labels.notesOfLesson.colRemarks}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(draft.generated_content?.periods || []).map(
                    (period, pIdx) => (
                      <tr key={pIdx}>
                        {/* Date & Period */}
                        <td>
                          <div style={{ fontWeight: 700, color: "#1e3a8a" }}>
                            {period.date || "—"}
                          </div>
                          <div style={{ marginTop: "4px", fontSize: "12px" }}>
                            {labels.period} {period.period_number} /{" "}
                            {draft.total_periods}
                          </div>
                          <div
                            style={{
                              marginTop: "2px",
                              fontSize: "11px",
                              color: "#475569",
                            }}
                          >
                            ({period.duration_minutes || draft.minutes_per_period}{" "}
                            {labels.minutesUnit})
                          </div>
                        </td>

                        {/* Topic & Competency Level */}
                        <td>
                          <div
                            style={{
                              fontWeight: 700,
                              color: "#0f172a",
                              marginBottom: "6px",
                            }}
                          >
                            {period.lesson_subtopic}
                          </div>
                          <div style={{ fontSize: "11.5px", color: "#334155" }}>
                            <strong>{labels.colCompetencyLevel}:</strong>{" "}
                            {period.competency_level}
                          </div>
                        </td>

                        {/* Learning Outcomes & Concise Teaching Summary */}
                        <td>
                          <div style={{ marginBottom: "6px" }}>
                            <strong style={{ color: "#1d4ed8" }}>
                              {labels.colLearningOutcomes}:
                            </strong>
                            <ul
                              style={{
                                margin: "3px 0 0 0",
                                paddingLeft: "16px",
                                listStyleType: "disc",
                              }}
                            >
                              {(period.learning_outcomes || []).map(
                                (lo, idx) => (
                                  <li key={idx} style={{ marginBottom: "2px" }}>
                                    {lo}
                                  </li>
                                )
                              )}
                            </ul>
                          </div>

                          <div
                            style={{
                              borderTop: "1px dashed #cbd5e1",
                              paddingTop: "6px",
                              display: "flex",
                              flexDirection: "column",
                              gap: "4px",
                            }}
                          >
                            {FIVE_E_KEYS.map((stepKey) => {
                              const step =
                                period.teaching_learning_process?.[stepKey];
                              if (!step) return null;
                              return (
                                <div key={stepKey} style={{ fontSize: "12px" }}>
                                  <strong style={{ color: "#1e3a8a" }}>
                                    {labels.fiveE[stepKey]} ({step.time_minutes}{" "}
                                    {labels.minutesUnit}):
                                  </strong>{" "}
                                  {step.teacher_activity}
                                </div>
                              );
                            })}
                          </div>
                        </td>

                        {/* Teaching Aids, Assessment & Homework */}
                        <td>
                          <div style={{ marginBottom: "6px" }}>
                            <strong style={{ color: "#1d4ed8" }}>
                              {labels.colTeachingAids}:
                            </strong>
                            <ul
                              style={{
                                margin: "2px 0 0 0",
                                paddingLeft: "15px",
                                listStyleType: "disc",
                              }}
                            >
                              {(period.teaching_aids || []).map((a, i) => (
                                <li key={i}>{a}</li>
                              ))}
                            </ul>
                          </div>

                          <div
                            style={{
                              borderTop: "1px dashed #cbd5e1",
                              paddingTop: "5px",
                              marginBottom: "6px",
                            }}
                          >
                            <strong style={{ color: "#1d4ed8" }}>
                              {labels.colAssessment}:
                            </strong>
                            <ul
                              style={{
                                margin: "2px 0 0 0",
                                paddingLeft: "15px",
                                listStyleType: "disc",
                              }}
                            >
                              {(period.assessment || []).map((a, i) => (
                                <li key={i}>{a}</li>
                              ))}
                            </ul>
                          </div>

                          {period.homework && (
                            <div
                              style={{
                                borderTop: "1px dashed #cbd5e1",
                                paddingTop: "5px",
                                fontSize: "11.5px",
                              }}
                            >
                              <strong style={{ color: "#1e3a8a" }}>
                                {labels.homework}:
                              </strong>{" "}
                              {period.homework}
                            </div>
                          )}
                        </td>

                        {/* Teacher's Self-Evaluation / Remarks */}
                        <td>
                          {editMode ? (
                            <textarea
                              rows={6}
                              value={period.remarks || ""}
                              placeholder={
                                labels.notesOfLesson.remarksPlaceholder
                              }
                              onChange={(e) =>
                                updatePeriod(pIdx, (p) => ({
                                  ...p,
                                  remarks: e.target.value,
                                }))
                              }
                              style={{
                                width: "100%",
                                border: "1px solid #94a3b8",
                                borderRadius: "4px",
                                padding: "4px",
                                fontSize: "11.5px",
                              }}
                            />
                          ) : (
                            <div
                              style={{
                                minHeight: "80px",
                                fontSize: "12px",
                                color: period.remarks ? "#0f172a" : "#94a3b8",
                                whiteSpace: "pre-wrap",
                              }}
                            >
                              {period.remarks || ""}
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            {/* Official Signature Footer */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: "24px",
                marginTop: "28px",
                paddingTop: "10px",
                fontSize: "11.5px",
                color: "#334155",
                textAlign: "center",
              }}
            >
              <div>
                <div
                  style={{
                    borderTop: "1px dotted #475569",
                    paddingTop: "5px",
                  }}
                >
                  {labels.teacherSignature}
                </div>
              </div>
              <div>
                <div
                  style={{
                    borderTop: "1px dotted #475569",
                    paddingTop: "5px",
                  }}
                >
                  {labels.sectionalHeadSignature}
                </div>
              </div>
              <div>
                <div
                  style={{
                    borderTop: "1px dotted #475569",
                    paddingTop: "5px",
                  }}
                >
                  {labels.principalSignature}
                </div>
              </div>
            </div>
          </article>
        ) : draft.lp_format === "english" ? (
          /* ================= OFFICIAL ENGLISH SUBJECT LESSON PLAN FORMAT ================= */
          (draft.generated_content?.periods || []).map((period, pIdx) => (
            <article
              key={pIdx}
              className="nie-period-sheet rounded-2xl p-5 sm:p-7 shadow-sm"
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #cbd5e1",
                pageBreakAfter:
                  pIdx < draft.generated_content.periods.length - 1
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
                  ENGLISH LESSON PLAN — LESSON {period.period_number}
                </h1>
                <p
                  style={{
                    fontSize: "11.5px",
                    color: "#475569",
                    margin: "3px 0 0 0",
                  }}
                >
                  {draft.school} · {draft.teacher_name}
                </p>
              </div>

              <table className="nie-table">
                <tbody>
                  <tr>
                    <th style={{ width: "26%" }}>1. Date</th>
                    <td>{period.date || "—"}</td>
                    <th style={{ width: "22%" }}>2. Subject</th>
                    <td>{draft.subject}</td>
                  </tr>
                  <tr>
                    <th>3. Grade & Term</th>
                    <td>
                      {draft.grade} ({draft.term})
                    </td>
                    <th>4. Duration</th>
                    <td>
                      {period.duration_minutes || draft.minutes_per_period} mins
                    </td>
                  </tr>
                  <tr>
                    <th>5. Unit / Lesson</th>
                    <td colSpan={3}>
                      {draft.generated_content.unit_title} —{" "}
                      {period.lesson_subtopic}
                    </td>
                  </tr>
                  <tr>
                    <th>6. Competency</th>
                    <td colSpan={3}>
                      {draft.plan_mode === "template" ? (
                        <div style={{ height: "28px" }} />
                      ) : (
                        period.competency
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>7. Competency Level</th>
                    <td colSpan={3}>
                      {draft.plan_mode === "template" ? (
                        <div style={{ height: "28px" }} />
                      ) : (
                        period.competency_level
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>8. Subject Content</th>
                    <td colSpan={3}>
                      {draft.plan_mode === "template" ? (
                        <div style={{ height: "28px" }} />
                      ) : (
                        period.lesson_subtopic
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>9. Learning Outcomes</th>
                    <td colSpan={3}>
                      {draft.plan_mode === "template" ? (
                        <div style={{ height: "48px" }} />
                      ) : (
                        <ul style={{ margin: 0, paddingLeft: "18px", listStyleType: "disc" }}>
                          {(period.learning_outcomes || []).map((o, i) => (
                            <li key={i}>{o}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>10. Teaching Aids / Annexes</th>
                    <td colSpan={3}>
                      {draft.plan_mode === "template" ? (
                        <div style={{ height: "32px" }} />
                      ) : (
                        (period.teaching_aids || []).join(" · ")
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>11. Setting the Scene</th>
                    <td colSpan={3}>
                      {draft.plan_mode === "template" ? (
                        <div style={{ height: "42px" }} />
                      ) : (
                        <>
                          <strong>Teacher:</strong>{" "}
                          {period.teaching_learning_process?.engagement?.teacher_activity}
                          <br />
                          <strong>Students:</strong>{" "}
                          {period.teaching_learning_process?.engagement?.student_activity}
                        </>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>12. Learning–Teaching Process (STEP 01 – 04)</th>
                    <td colSpan={3}>
                      {draft.plan_mode === "template" ? (
                        <div style={{ height: "140px" }} />
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                          {(
                            [
                              ["STEP 01 (Presentation / Exploration)", "exploration"],
                              ["STEP 02 (Practice / Explanation)", "explanation"],
                              ["STEP 03 (Production / Elaboration)", "elaboration"],
                              ["STEP 04 (Consolidation / Evaluation)", "evaluation"],
                            ] as const
                          ).map(([title, key]) => {
                            const st = period.teaching_learning_process?.[key];
                            if (!st) return null;
                            return (
                              <div
                                key={key}
                                style={{
                                  borderBottom: "1px dashed #cbd5e1",
                                  paddingBottom: "5px",
                                }}
                              >
                                <strong style={{ color: "#1e3a8a" }}>
                                  {title} ({st.time_minutes} mins):
                                </strong>{" "}
                                {st.teacher_activity} /{" "}
                                <em>{st.student_activity}</em>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>13. Evaluation & Feedback</th>
                    <td colSpan={3}>
                      {draft.plan_mode === "template" ? (
                        <div style={{ height: "40px" }} />
                      ) : (
                        (period.assessment || []).join(" · ")
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>14. Follow-up Activity</th>
                    <td colSpan={3}>
                      {draft.plan_mode === "template" ? (
                        <div style={{ height: "28px" }} />
                      ) : (
                        period.homework
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>15. Reflective Journal</th>
                    <td colSpan={3}>
                      <div style={{ minHeight: "48px" }}>
                        {period.remarks || ""}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: "24px",
                  marginTop: "24px",
                  paddingTop: "10px",
                  fontSize: "11.5px",
                  color: "#334155",
                  textAlign: "center",
                }}
              >
                <div style={{ borderTop: "1px dotted #475569", paddingTop: "5px" }}>
                  Teacher&apos;s Signature
                </div>
                <div style={{ borderTop: "1px dotted #475569", paddingTop: "5px" }}>
                  Sectional Head&apos;s Signature
                </div>
                <div style={{ borderTop: "1px dotted #475569", paddingTop: "5px" }}>
                  Principal&apos;s Signature
                </div>
              </div>
            </article>
          ))
        ) : (
          (draft.generated_content?.periods || []).map((period, pIdx) => (
          <article
            key={pIdx}
            className="nie-period-sheet rounded-2xl p-5 sm:p-7 shadow-sm"
            style={{
              backgroundColor: "#ffffff",
              border: "1px solid #cbd5e1",
              pageBreakAfter:
                pIdx < draft.generated_content.periods.length - 1
                  ? "always"
                  : "auto",
            }}
          >
            {/* Official Document Header */}
            <div
              style={{
                borderBottom: "2px solid #1d4ed8",
                paddingBottom: "10px",
                marginBottom: "14px",
                textAlign: "center",
              }}
            >
              <h1
                style={{
                  fontSize: "18px",
                  fontWeight: 800,
                  color: "#1e3a8a",
                  margin: 0,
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
                {labels.documentTitle}
              </h1>
              <p
                style={{
                  fontSize: "11.5px",
                  color: "#475569",
                  margin: "3px 0 0 0",
                }}
              >
                {labels.subtitle}
              </p>
            </div>

            {/* Metadata Header Block */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                gap: "8px 16px",
                padding: "10px 12px",
                marginBottom: "14px",
                backgroundColor: "#f8fafc",
                border: "1px solid #94a3b8",
                borderRadius: "6px",
                fontSize: "12.5px",
              }}
            >
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.school}:{" "}
                </span>
                <span>{draft.school}</span>
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.teacher}:{" "}
                </span>
                <span>{draft.teacher_name}</span>
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.grade}:{" "}
                </span>
                <span>{draft.grade}</span>
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.subject}:{" "}
                </span>
                <span>{draft.subject}</span>
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.term}:{" "}
                </span>
                <span>{labels.terms[draft.term] || draft.term}</span>
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.date}:{" "}
                </span>
                {editMode ? (
                  <input
                    type="date"
                    value={period.date || ""}
                    onChange={(e) =>
                      updatePeriod(pIdx, (p) => ({
                        ...p,
                        date: e.target.value,
                      }))
                    }
                    style={{
                      border: "1px solid #94a3b8",
                      borderRadius: "4px",
                      padding: "1px 4px",
                      fontSize: "12px",
                    }}
                  />
                ) : (
                  <span>{period.date || "—"}</span>
                )}
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.period}:{" "}
                </span>
                <span>
                  {period.period_number} / {draft.total_periods}
                </span>
              </div>
              <div>
                <span style={{ fontWeight: 700, color: "#334155" }}>
                  {labels.duration}:{" "}
                </span>
                <span>
                  {period.duration_minutes || draft.minutes_per_period}{" "}
                  {labels.minutesUnit}
                </span>
              </div>
            </div>

            {/* Unit & Subtopic Row */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
                marginBottom: "12px",
                fontSize: "13px",
              }}
            >
              <div style={{ flex: "1 1 240px" }}>
                <strong style={{ color: "#1e3a8a" }}>{labels.unitTitle}: </strong>
                {editMode ? (
                  <input
                    type="text"
                    value={draft.generated_content.unit_title}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        generated_content: {
                          ...prev.generated_content,
                          unit_title: e.target.value,
                        },
                      }))
                    }
                    style={{
                      width: "100%",
                      border: "1px solid #94a3b8",
                      borderRadius: "4px",
                      padding: "3px 6px",
                      marginTop: "2px",
                    }}
                  />
                ) : (
                  <span>{draft.generated_content.unit_title}</span>
                )}
              </div>
              <div style={{ flex: "1 1 240px" }}>
                <strong style={{ color: "#1e3a8a" }}>{labels.subtopic}: </strong>
                {editMode ? (
                  <input
                    type="text"
                    value={period.lesson_subtopic}
                    onChange={(e) =>
                      updatePeriod(pIdx, (p) => ({
                        ...p,
                        lesson_subtopic: e.target.value,
                      }))
                    }
                    style={{
                      width: "100%",
                      border: "1px solid #94a3b8",
                      borderRadius: "4px",
                      padding: "3px 6px",
                      marginTop: "2px",
                    }}
                  />
                ) : (
                  <span>{period.lesson_subtopic}</span>
                )}
              </div>
            </div>

            {/* Official 6-Column NIE Table */}
            <div style={{ overflowX: "auto" }}>
              <table className="nie-table">
                <thead>
                  <tr>
                    <th style={{ width: "13%" }}>{labels.colCompetency}</th>
                    <th style={{ width: "13%" }}>{labels.colCompetencyLevel}</th>
                    <th style={{ width: "16%" }}>{labels.colLearningOutcomes}</th>
                    <th style={{ width: "32%" }}>
                      {labels.colTeachingLearningProcess}
                    </th>
                    <th style={{ width: "13%" }}>{labels.colTeachingAids}</th>
                    <th style={{ width: "13%" }}>{labels.colAssessment}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {/* Competency */}
                    <td>
                      {editMode ? (
                        <textarea
                          rows={6}
                          value={period.competency}
                          onChange={(e) =>
                            updatePeriod(pIdx, (p) => ({
                              ...p,
                              competency: e.target.value,
                            }))
                          }
                          style={{
                            width: "100%",
                            border: "1px solid #94a3b8",
                            borderRadius: "4px",
                            padding: "4px",
                            fontSize: "12px",
                          }}
                        />
                      ) : (
                        <p style={{ margin: 0 }}>{period.competency}</p>
                      )}
                    </td>

                    {/* Competency Level */}
                    <td>
                      {editMode ? (
                        <textarea
                          rows={6}
                          value={period.competency_level}
                          onChange={(e) =>
                            updatePeriod(pIdx, (p) => ({
                              ...p,
                              competency_level: e.target.value,
                            }))
                          }
                          style={{
                            width: "100%",
                            border: "1px solid #94a3b8",
                            borderRadius: "4px",
                            padding: "4px",
                            fontSize: "12px",
                          }}
                        />
                      ) : (
                        <p style={{ margin: 0 }}>{period.competency_level}</p>
                      )}
                    </td>

                    {/* Learning Outcomes */}
                    <td>
                      {editMode ? (
                        <textarea
                          rows={8}
                          value={(period.learning_outcomes || []).join("\n")}
                          onChange={(e) =>
                            updatePeriod(pIdx, (p) => ({
                              ...p,
                              learning_outcomes: e.target.value
                                .split("\n")
                                .filter((line) => line.trim().length > 0),
                            }))
                          }
                          style={{
                            width: "100%",
                            border: "1px solid #94a3b8",
                            borderRadius: "4px",
                            padding: "4px",
                            fontSize: "12px",
                          }}
                        />
                      ) : (
                        <ul
                          style={{
                            margin: 0,
                            paddingLeft: "16px",
                            listStyleType: "disc",
                          }}
                        >
                          {(period.learning_outcomes || []).map((item, i) => (
                            <li key={i} style={{ marginBottom: "4px" }}>
                              {item}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>

                    {/* Teaching-Learning Process (5E Steps) */}
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        {FIVE_E_KEYS.map((stepKey) => {
                          const step = period.teaching_learning_process?.[stepKey];
                          if (!step) return null;
                          return (
                            <div
                              key={stepKey}
                              style={{
                                borderBottom:
                                  stepKey !== "evaluation"
                                    ? "1px dashed #cbd5e1"
                                    : "none",
                                paddingBottom:
                                  stepKey !== "evaluation" ? "6px" : "0",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  fontWeight: 700,
                                  color: "#1d4ed8",
                                  marginBottom: "3px",
                                }}
                              >
                                <span>{labels.fiveE[stepKey]}</span>
                                <span
                                  style={{
                                    fontSize: "11px",
                                    color: "#475569",
                                    fontWeight: 600,
                                  }}
                                >
                                  ({step.time_minutes} {labels.minutesUnit})
                                </span>
                              </div>

                              {editMode ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                                  <textarea
                                    rows={2}
                                    value={step.teacher_activity}
                                    onChange={(e) =>
                                      updatePeriod(pIdx, (p) => ({
                                        ...p,
                                        teaching_learning_process: {
                                          ...p.teaching_learning_process,
                                          [stepKey]: {
                                            ...p.teaching_learning_process[stepKey],
                                            teacher_activity: e.target.value,
                                          },
                                        },
                                      }))
                                    }
                                    style={{
                                      width: "100%",
                                      border: "1px solid #94a3b8",
                                      borderRadius: "4px",
                                      padding: "3px",
                                      fontSize: "11.5px",
                                    }}
                                  />
                                  <textarea
                                    rows={2}
                                    value={step.student_activity}
                                    onChange={(e) =>
                                      updatePeriod(pIdx, (p) => ({
                                        ...p,
                                        teaching_learning_process: {
                                          ...p.teaching_learning_process,
                                          [stepKey]: {
                                            ...p.teaching_learning_process[stepKey],
                                            student_activity: e.target.value,
                                          },
                                        },
                                      }))
                                    }
                                    style={{
                                      width: "100%",
                                      border: "1px solid #94a3b8",
                                      borderRadius: "4px",
                                      padding: "3px",
                                      fontSize: "11.5px",
                                    }}
                                  />
                                </div>
                              ) : (
                                <>
                                  <p style={{ margin: "0 0 2px 0" }}>
                                    <strong>{labels.teacherActivity}:</strong>{" "}
                                    {step.teacher_activity}
                                  </p>
                                  <p style={{ margin: 0 }}>
                                    <strong>{labels.studentActivity}:</strong>{" "}
                                    {step.student_activity}
                                  </p>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </td>

                    {/* Teaching Aids */}
                    <td>
                      {editMode ? (
                        <textarea
                          rows={8}
                          value={(period.teaching_aids || []).join("\n")}
                          onChange={(e) =>
                            updatePeriod(pIdx, (p) => ({
                              ...p,
                              teaching_aids: e.target.value
                                .split("\n")
                                .filter((line) => line.trim().length > 0),
                            }))
                          }
                          style={{
                            width: "100%",
                            border: "1px solid #94a3b8",
                            borderRadius: "4px",
                            padding: "4px",
                            fontSize: "12px",
                          }}
                        />
                      ) : (
                        <ul
                          style={{
                            margin: 0,
                            paddingLeft: "16px",
                            listStyleType: "disc",
                          }}
                        >
                          {(period.teaching_aids || []).map((item, i) => (
                            <li key={i} style={{ marginBottom: "4px" }}>
                              {item}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>

                    {/* Assessment / Evaluation */}
                    <td>
                      {editMode ? (
                        <textarea
                          rows={8}
                          value={(period.assessment || []).join("\n")}
                          onChange={(e) =>
                            updatePeriod(pIdx, (p) => ({
                              ...p,
                              assessment: e.target.value
                                .split("\n")
                                .filter((line) => line.trim().length > 0),
                            }))
                          }
                          style={{
                            width: "100%",
                            border: "1px solid #94a3b8",
                            borderRadius: "4px",
                            padding: "4px",
                            fontSize: "12px",
                          }}
                        />
                      ) : (
                        <ul
                          style={{
                            margin: 0,
                            paddingLeft: "16px",
                            listStyleType: "disc",
                          }}
                        >
                          {(period.assessment || []).map((item, i) => (
                            <li key={i} style={{ marginBottom: "4px" }}>
                              {item}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Follow-up / Homework */}
            {period.homework && (
              <div
                style={{
                  marginTop: "10px",
                  padding: "8px 10px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  borderRadius: "4px",
                  fontSize: "12.5px",
                }}
              >
                <strong style={{ color: "#1e3a8a" }}>{labels.homework}: </strong>
                {editMode ? (
                  <input
                    type="text"
                    value={period.homework}
                    onChange={(e) =>
                      updatePeriod(pIdx, (p) => ({
                        ...p,
                        homework: e.target.value,
                      }))
                    }
                    style={{
                      width: "100%",
                      border: "1px solid #94a3b8",
                      borderRadius: "4px",
                      padding: "3px 6px",
                      marginTop: "3px",
                    }}
                  />
                ) : (
                  <span>{period.homework}</span>
                )}
              </div>
            )}

            {/* Official Signature Footer */}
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
              <div>
                <div
                  style={{
                    borderTop: "1px dotted #475569",
                    paddingTop: "5px",
                  }}
                >
                  {labels.teacherSignature}
                </div>
              </div>
              <div>
                <div
                  style={{
                    borderTop: "1px dotted #475569",
                    paddingTop: "5px",
                  }}
                >
                  {labels.sectionalHeadSignature}
                </div>
              </div>
              <div>
                <div
                  style={{
                    borderTop: "1px dotted #475569",
                    paddingTop: "5px",
                  }}
                >
                  {labels.principalSignature}
                </div>
              </div>
            </div>
          </article>
        )))}
      </div>
    </div>
  );
}
