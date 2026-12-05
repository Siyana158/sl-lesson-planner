"use client";

import { useState, useEffect } from "react";
import {
  Sparkles,
  Calendar,
  BookOpen,
  Clock,
  FileUp,
  Link2,
  Camera,
  X,
  AlertCircle,
  Loader2,
  FileText,
  Globe2,
} from "lucide-react";
import { COMMON_SUBJECTS, GRADES, TERMS } from "@/lib/i18n";
import { CameraScanner } from "@/components/CameraScanner";
import type {
  LessonLanguage,
  LessonPlanFormInput,
  LessonPlanFormat,
  PlanMode,
  SchoolSection,
  SchoolTerm,
} from "@/types/lesson-plan";

interface LessonPlanFormProps {
  defaultSchool?: string;
  defaultTeacher?: string;
  defaultLanguage?: LessonLanguage;
  onGenerate: (form: LessonPlanFormInput, file: File | null) => Promise<void>;
  generating: boolean;
  error: string | null;
}

function getOffsetDateString(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export function LessonPlanForm({
  defaultSchool = "",
  defaultTeacher = "",
  defaultLanguage = "Tamil",
  onGenerate,
  generating,
  error,
}: LessonPlanFormProps) {
  const [language, setLanguage] = useState<LessonLanguage>(defaultLanguage);
  const [school, setSchool] = useState(defaultSchool);
  const [teacherName, setTeacherName] = useState(defaultTeacher);
  const [grade, setGrade] = useState("Grade 10");
  const [subject, setSubject] = useState("Science");
  const [term, setTerm] = useState<SchoolTerm>("Term 1");
  const [minutesPerPeriod, setMinutesPerPeriod] = useState(40);
  const [totalPeriods, setTotalPeriods] = useState(2);
  const [periodDates, setPeriodDates] = useState<string[]>([
    getOffsetDateString(0),
    getOffsetDateString(1),
  ]);
  const [notes, setNotes] = useState("");
  const [section, setSection] = useState<SchoolSection>("secondary");
  const [lpFormat, setLpFormat] = useState<LessonPlanFormat>("general");
  const [planMode, setPlanMode] = useState<PlanMode>("full");

  // Source material
  const [sourceMode, setSourceMode] = useState<
    "none" | "url" | "camera" | "upload"
  >("none");
  const [sourceUrl, setSourceUrl] = useState("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pageFrom, setPageFrom] = useState("");
  const [pageTo, setPageTo] = useState("");

  useEffect(() => {
    if (defaultSchool && !school) setSchool(defaultSchool);
  }, [defaultSchool, school]);

  useEffect(() => {
    if (defaultTeacher && !teacherName) setTeacherName(defaultTeacher);
  }, [defaultTeacher, teacherName]);

  useEffect(() => {
    setLanguage(defaultLanguage);
  }, [defaultLanguage]);

  // Dynamically resize periodDates array when totalPeriods changes
  function handleTotalPeriodsChange(value: number) {
    const clamped = Math.max(1, Math.min(15, value || 1));
    setTotalPeriods(clamped);
    setPeriodDates((prev) => {
      if (clamped === prev.length) return prev;
      if (clamped < prev.length) return prev.slice(0, clamped);
      const next = [...prev];
      const baseDateStr = prev[prev.length - 1] || getOffsetDateString(0);
      const baseDate = new Date(baseDateStr);
      for (let i = prev.length; i < clamped; i++) {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + (i - prev.length + 1));
        next.push(d.toISOString().slice(0, 10));
      }
      return next;
    });
  }

  function handleDateChange(index: number, value: string) {
    setPeriodDates((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      setFileError("File exceeds the 5 MB maximum limit. Please choose a smaller PDF or TXT file.");
      return;
    }

    const validTypes = [
      "application/pdf",
      "text/plain",
      "image/jpeg",
      "image/png",
      "image/webp",
    ];
    if (!validTypes.includes(file.type) && !file.name.endsWith(".txt") && !file.name.endsWith(".pdf")) {
      setFileError("Please upload a PDF, TXT, or Image file.");
      return;
    }

    setUploadedFile(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFileError(null);

    const payload: LessonPlanFormInput = {
      language,
      school: school.trim(),
      teacher_name: teacherName.trim(),
      grade,
      subject: subject.trim(),
      term,
      minutes_per_period: minutesPerPeriod,
      total_periods: totalPeriods,
      period_dates: periodDates.slice(0, totalPeriods),
      notes: notes.trim(),
      section,
      plan_mode: planMode,
      lp_format: lpFormat,
      source_mode: sourceMode,
      source_url: sourceMode === "url" ? sourceUrl.trim() : "",
      page_from: pageFrom.trim(),
      page_to: pageTo.trim(),
    };

    const fileToSend =
      sourceMode === "upload" || sourceMode === "camera" ? uploadedFile : null;

    await onGenerate(payload, fileToSend);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Generation Error</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* 1. Language Selector (Required) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-1">
          <Globe2 className="h-5 w-5 text-blue-700" />
          <h2 className="text-base font-bold text-slate-900">
            1. Lesson Plan Language{" "}
            <span className="text-red-500" aria-hidden="true">
              *
            </span>
          </h2>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          The entire generated NIE lesson plan and official PDF table will be
          written strictly in your selected language.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Lesson plan language">
          {(
            [
              {
                value: "Tamil",
                native: "தமிழ்",
                sub: "Tamil Medium (பாடத்திட்டம்)",
                fontClass: "font-tamil",
              },
              {
                value: "Sinhala",
                native: "සිංහල",
                sub: "Sinhala Medium (පාඩම් සැලැස්ම)",
                fontClass: "font-sinhala",
              },
              {
                value: "English",
                native: "English",
                sub: "English Medium (Lesson Plan)",
                fontClass: "font-sans",
              },
            ] as const
          ).map((option) => {
            const active = language === option.value;
            return (
              <label
                key={option.value}
                className={`relative flex items-center gap-3 rounded-xl border-2 p-3.5 cursor-pointer transition ${
                  active
                    ? "border-blue-700 bg-blue-50/70 shadow-xs"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <input
                  type="radio"
                  name="language"
                  value={option.value}
                  checked={active}
                  onChange={() => setLanguage(option.value)}
                  className="h-4 w-4 accent-blue-700"
                  required
                />
                <div className={option.fontClass}>
                  <div className="text-base font-bold text-slate-900">
                    {option.native}
                  </div>
                  <div className="text-xs text-slate-500">{option.sub}</div>
                </div>
              </label>
            );
          })}
        </div>

        {/* Section / Lesson Format & Plan Mode */}
        <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              Lesson Plan Format (பிரிவு / வடிவம்)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: "general" as LessonPlanFormat,
                    sec: "secondary" as SchoolSection,
                    label: "NIE 5E (6–13)",
                  },
                  {
                    id: "primary" as LessonPlanFormat,
                    sec: "primary" as SchoolSection,
                    label: "Primary (1–5)",
                  },
                  {
                    id: "english" as LessonPlanFormat,
                    sec: "secondary" as SchoolSection,
                    label: "English Format",
                  },
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => {
                    setLpFormat(fmt.id);
                    setSection(fmt.sec);
                    if (fmt.id === "english") {
                      setLanguage("English");
                      setSubject("English Language");
                    } else if (fmt.id === "primary") {
                      setGrade("Grade 4");
                    }
                  }}
                  className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                    lpFormat === fmt.id
                      ? "border-blue-700 bg-blue-700 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              Output Mode (முழுமையானது / டெம்ப்ளேட்)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPlanMode("full")}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                  planMode === "full"
                    ? "border-blue-700 bg-blue-50 text-blue-950"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                ✅ Full AI Plan
              </button>
              <button
                type="button"
                onClick={() => setPlanMode("template")}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                  planMode === "template"
                    ? "border-blue-700 bg-blue-50 text-blue-950"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                📝 Blank A4 Template
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Class Details */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <BookOpen className="h-5 w-5 text-blue-700" />
          <h2 className="text-base font-bold text-slate-900">
            2. Class & School Details
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="school"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              School Name <span className="text-red-500">*</span>
            </label>
            <input
              id="school"
              type="text"
              required
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="e.g. J/Hindu College / Royal College"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
          </div>

          <div>
            <label
              htmlFor="teacherName"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              Teacher Name <span className="text-red-500">*</span>
            </label>
            <input
              id="teacherName"
              type="text"
              required
              value={teacherName}
              onChange={(e) => setTeacherName(e.target.value)}
              placeholder="e.g. Mr. R. Karthikeyan"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
          </div>

          <div>
            <label
              htmlFor="grade"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              Grade (1–13) <span className="text-red-500">*</span>
            </label>
            <select
              id="grade"
              required
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            >
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="subject"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              id="subject"
              type="text"
              list="sl-subjects-list"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Science / விஞ்ஞானம் / විද්‍යාව"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
            <datalist id="sl-subjects-list">
              {COMMON_SUBJECTS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Term <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {TERMS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTerm(t)}
                  className={`rounded-xl border py-2.5 text-sm font-semibold transition cursor-pointer ${
                    term === t
                      ? "border-blue-700 bg-blue-700 text-white shadow-xs"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Schedule Settings & Dynamic Period Dates */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="h-5 w-5 text-blue-700" />
          <h2 className="text-base font-bold text-slate-900">
            3. Schedule & Multi-Period Dates
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="minutesPerPeriod"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              Minutes per Period <span className="text-red-500">*</span>
            </label>
            <input
              id="minutesPerPeriod"
              type="number"
              min={15}
              max={180}
              required
              value={minutesPerPeriod}
              onChange={(e) =>
                setMinutesPerPeriod(Math.max(15, Number(e.target.value) || 40))
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
          </div>

          <div>
            <label
              htmlFor="totalPeriods"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              How Many Periods to Teach? <span className="text-red-500">*</span>
            </label>
            <input
              id="totalPeriods"
              type="number"
              min={1}
              max={15}
              required
              value={totalPeriods}
              onChange={(e) => handleTotalPeriodsChange(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
          </div>
        </div>

        {/* Dynamic Period Date Inputs */}
        <div className="mt-4">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-2">
            <Calendar className="h-4 w-4 text-blue-700" />
            <span>Period Dates ({totalPeriods} {totalPeriods === 1 ? "Period" : "Periods"})</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {Array.from({ length: totalPeriods }, (_, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
              >
                <label
                  htmlFor={`period-date-${idx}`}
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Period {idx + 1} Date
                </label>
                <input
                  id={`period-date-${idx}`}
                  type="date"
                  required
                  value={periodDates[idx] || ""}
                  onChange={(e) => handleDateChange(idx, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Notes / Topic */}
        <div className="mt-4">
          <label
            htmlFor="notes"
            className="block text-sm font-semibold text-slate-700 mb-1.5"
          >
            Lesson Topic / Teacher Notes{" "}
            <span className="text-slate-400 font-normal">(Optional)</span>
          </label>
          <textarea
            id="notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Unit 3: Photosynthesis — focus on light-dependent reactions and leaf structure experiment..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
          />
        </div>
      </section>

      {/* 4. Textbook / Source Material Input (Optional) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              4. Textbook / Source Material{" "}
              <span className="text-slate-400 font-normal text-sm">
                (Optional)
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Attach textbook pages so Gemini aligns competencies and exercises
              with your exact chapter.
            </p>
          </div>
        </div>

        {/* Source Option Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
          {[
            { id: "none" as const, label: "No File", icon: BookOpen },
            { id: "upload" as const, label: "Upload PDF/TXT", icon: FileUp },
            { id: "camera" as const, label: "Camera Scan", icon: Camera },
            { id: "url" as const, label: "Book / PDF URL", icon: Link2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = sourceMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSourceMode(tab.id);
                  setFileError(null);
                  if (tab.id === "none" || tab.id === "url") {
                    setUploadedFile(null);
                  }
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  active
                    ? "border-blue-700 bg-blue-50 text-blue-950"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Option A: Book / PDF URL */}
        {sourceMode === "url" && (
          <div className="space-y-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
            <div>
              <label
                htmlFor="sourceUrl"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Textbook / PDF URL
              </label>
              <input
                id="sourceUrl"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://edupub.gov.lk/Administrator/Tamil/10/science.pdf"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Page From (Optional)
                </label>
                <input
                  type="number"
                  min={1}
                  value={pageFrom}
                  onChange={(e) => setPageFrom(e.target.value)}
                  placeholder="e.g. 12"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Page To (Optional)
                </label>
                <input
                  type="number"
                  min={1}
                  value={pageTo}
                  onChange={(e) => setPageTo(e.target.value)}
                  placeholder="e.g. 16"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* Option B: Camera Document Scanner */}
        {sourceMode === "camera" && (
          <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
            <CameraScanner
              onPdfReady={(file) => setUploadedFile(file)}
              readyFileName={uploadedFile ? uploadedFile.name : null}
              onClear={() => setUploadedFile(null)}
            />
          </div>
        )}

        {/* Option C: Upload PDF / TXT (Max 5 MB) */}
        {sourceMode === "upload" && (
          <div className="space-y-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
            {uploadedFile ? (
              <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-5 w-5 text-blue-700 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-blue-950 truncate">
                      {uploadedFile.name}
                    </p>
                    <p className="text-xs text-blue-700">
                      {(uploadedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadedFile(null)}
                  className="rounded-lg p-1.5 text-blue-800 hover:bg-blue-100 cursor-pointer"
                  title="Remove file"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-6 text-center hover:border-blue-500 hover:bg-blue-50/30 transition cursor-pointer">
                <FileUp className="h-7 w-7 text-blue-700 mb-2" />
                <span className="text-sm font-semibold text-slate-800">
                  Click to upload Textbook PDF or TXT file
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  Maximum file size: 5 MB (PDF, TXT, JPG, PNG)
                </span>
                <input
                  type="file"
                  accept=".pdf,.txt,application/pdf,text/plain,image/*"
                  onChange={handleFileInput}
                  className="hidden"
                />
              </label>
            )}

            {fileError && (
              <p className="text-xs font-medium text-red-600">{fileError}</p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Page From (for PDF)
                </label>
                <input
                  type="number"
                  min={1}
                  value={pageFrom}
                  onChange={(e) => setPageFrom(e.target.value)}
                  placeholder="e.g. 1"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Page To (for PDF)
                </label>
                <input
                  type="number"
                  min={1}
                  value={pageTo}
                  onChange={(e) => setPageTo(e.target.value)}
                  placeholder="e.g. 5"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Submit Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
        <button
          type="submit"
          disabled={generating}
          className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-blue-700 px-7 py-3.5 text-base font-bold text-white shadow-md hover:bg-blue-800 disabled:opacity-60 transition cursor-pointer"
        >
          {generating ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Generating {totalPeriods}-Period NIE Lesson Plan...
            </>
          ) : (
            <>
              <Sparkles className="h-5 w-5 text-amber-300" />
              Generate Official Lesson Plan
            </>
          )}
        </button>
      </div>
    </form>
  );
}
