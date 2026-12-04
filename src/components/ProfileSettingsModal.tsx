"use client";

import { useState, useRef } from "react";
import {
  X,
  Upload,
  Trash2,
  Save,
  Loader2,
  Building2,
  User,
  Globe2,
  Image as ImageIcon,
} from "lucide-react";
import type { LanguageCode, Profile } from "@/types/lesson-plan";

interface ProfileSettingsModalProps {
  profile: Profile | null;
  onSave: (updated: Partial<Profile>) => Promise<void>;
  onClose: () => void;
}

export function ProfileSettingsModal({
  profile,
  onSave,
  onClose,
}: ProfileSettingsModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [schoolName, setSchoolName] = useState(profile?.school_name || "");
  const [defaultLanguage, setDefaultLanguage] = useState<LanguageCode>(
    profile?.default_language || "ta"
  );
  const [logoUrl, setLogoUrl] = useState<string | null>(
    profile?.school_logo_url || null
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogoPick(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select a PNG, JPG, or WebP school logo image.");
      return;
    }

    try {
      // Resize logo neatly to max 160x160 PNG data URL (~15-30 KB) for crisp PDF rendering
      const rawUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = rawUrl;
      });

      const maxDim = 160;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      setLogoUrl(canvas.toDataURL("image/png"));
    } catch {
      setError("Could not process logo image. Please try another file.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave({
        full_name: fullName.trim(),
        school_name: schoolName.trim(),
        default_language: defaultLanguage,
        school_logo_url: logoUrl,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-blue-900 px-5 py-4 text-white">
          <div>
            <h2 className="text-base font-bold">
              School Logo & Teacher Profile
            </h2>
            <p className="text-xs text-blue-100/85">
              Appears automatically on all your official PDFs
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* School Crest / Logo Upload */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              School Crest / Logo (பாடசாலை இலச்சினை)
            </label>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleLogoPick}
              className="hidden"
            />
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt="School logo"
                    className="h-full w-full object-contain p-1"
                  />
                ) : (
                  <ImageIcon className="h-6 w-6 text-slate-300" />
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-700 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-100 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {logoUrl ? "Change Logo" : "Upload School Logo"}
                </button>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl(null)}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              <span className="inline-flex items-center gap-1.5">
                <User className="h-4 w-4 text-blue-700" />
                Teacher Full Name
              </span>
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Mrs. K. Selvarajah"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-blue-700" />
                School Name
              </span>
            </label>
            <input
              type="text"
              required
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="e.g. J/Hindu College"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Globe2 className="h-4 w-4 text-blue-700" />
                Default Medium
              </span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { code: "ta" as LanguageCode, label: "தமிழ்" },
                { code: "si" as LanguageCode, label: "සිංහල" },
                { code: "en" as LanguageCode, label: "English" },
              ].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setDefaultLanguage(opt.code)}
                  className={`rounded-xl border py-2 text-sm font-semibold cursor-pointer ${
                    defaultLanguage === opt.code
                      ? "border-blue-700 bg-blue-50 text-blue-900"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
