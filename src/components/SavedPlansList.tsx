"use client";

import { useState } from "react";
import {
  FileText,
  Trash2,
  Eye,
  Calendar,
  Clock,
  Search,
  FolderOpen,
  Plus,
} from "lucide-react";
import { getLanguageFontClass } from "@/lib/i18n";
import type { LessonPlanRecord } from "@/types/lesson-plan";

interface SavedPlansListProps {
  plans: LessonPlanRecord[];
  loading: boolean;
  onSelect: (plan: LessonPlanRecord) => void;
  onDelete: (id: string) => Promise<void>;
  onCreateNew: () => void;
}

export function SavedPlansList({
  plans,
  loading,
  onSelect,
  onDelete,
  onCreateNew,
}: SavedPlansListProps) {
  const [query, setQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = plans.filter((p) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      p.subject.toLowerCase().includes(q) ||
      p.grade.toLowerCase().includes(q) ||
      p.school.toLowerCase().includes(q) ||
      p.language.toLowerCase().includes(q) ||
      (p.generated_content?.lesson_topic || "").toLowerCase().includes(q)
    );
  });

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this saved lesson plan permanently?")) return;
    setDeletingId(id);
    try {
      await onDelete(id);
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Loading your saved lesson plans...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by subject, grade, school, or topic..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
          />
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Lesson Plan
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <FolderOpen className="mx-auto h-10 w-10 text-slate-300 mb-3" />
          <h3 className="text-base font-bold text-slate-800">
            {plans.length === 0
              ? "No saved lesson plans yet"
              : "No matching lesson plans"}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {plans.length === 0
              ? "Generate your first multi-period NIE lesson plan to see it saved here."
              : "Try clearing your search filter."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((plan) => (
            <div
              key={plan.id}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-blue-400 hover:shadow-md transition flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                      {plan.language}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      {plan.grade}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      {plan.term}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {new Date(plan.created_at).toLocaleDateString()}
                  </span>
                </div>

                <h3
                  className={`mt-3 text-base font-bold text-slate-900 line-clamp-1 ${getLanguageFontClass(
                    plan.language
                  )}`}
                >
                  {plan.subject} —{" "}
                  {plan.generated_content?.lesson_topic || plan.notes || "Lesson Plan"}
                </h3>

                <p className="mt-1 text-xs text-slate-500 truncate">
                  {plan.school} · {plan.teacher_name}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5 text-blue-700" />
                    {plan.total_periods} Period
                    {plan.total_periods > 1 ? "s" : ""}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-blue-700" />
                    {plan.minutes_per_period} mins/period
                  </span>
                  {plan.period_dates?.[0] && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-blue-700" />
                      {plan.period_dates[0]}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onSelect(plan)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100 transition cursor-pointer"
                >
                  <Eye className="h-4 w-4" />
                  Open / Edit / PDF
                </button>
                <button
                  type="button"
                  disabled={deletingId === plan.id}
                  onClick={() => handleDelete(plan.id)}
                  className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 transition cursor-pointer"
                  title="Delete lesson plan"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
