"use client";

import { useRef, useState } from "react";
import { Camera, FileText, Trash2, Plus, Loader2, CheckCircle2 } from "lucide-react";
import { PDFDocument } from "pdf-lib";

interface CapturedPage {
  id: string;
  dataUrl: string;
  mimeType: string;
}

interface CameraScannerProps {
  onPdfReady: (file: File) => void;
  readyFileName: string | null;
  onClear: () => void;
}

export function CameraScanner({
  onPdfReady,
  readyFileName,
  onClear,
}: CameraScannerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pages, setPages] = useState<CapturedPage[]>([]);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCapture(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newPages: CapturedPage[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      newPages.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        dataUrl,
        mimeType: file.type,
      });
    }

    setPages((prev) => [...prev, ...newPages]);
    if (inputRef.current) inputRef.current.value = "";
  }

  function removePage(id: string) {
    setPages((prev) => prev.filter((p) => p.id !== id));
  }

  async function convertPagesToPdf() {
    if (pages.length === 0) return;
    setBuilding(true);
    setError(null);

    try {
      const pdfDoc = await PDFDocument.create();

      for (const pageItem of pages) {
        // Compress/normalize via canvas to keep total PDF safely under 5MB
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = pageItem.dataUrl;
        });

        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.78);
        const base64 = jpegDataUrl.split(",")[1];
        const binaryStr = atob(base64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }

        const embedded = await pdfDoc.embedJpg(bytes);
        const pdfPage = pdfDoc.addPage([embedded.width, embedded.height]);
        pdfPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: embedded.width,
          height: embedded.height,
        });
      }

      const pdfBytes = await pdfDoc.save();
      if (pdfBytes.byteLength > 5 * 1024 * 1024) {
        setError(
          "Combined PDF exceeds 5 MB limit. Remove a few pages and try again."
        );
        return;
      }

      const copy = new Uint8Array(pdfBytes.byteLength);
      copy.set(pdfBytes);
      const pdfFile = new File(
        [copy.buffer],
        `scanned-textbook-${pages.length}pages.pdf`,
        { type: "application/pdf" }
      );
      onPdfReady(pdfFile);
    } catch (err) {
      console.error(err);
      setError("Failed to convert captured images into PDF.");
    } finally {
      setBuilding(false);
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        onChange={handleCapture}
        className="hidden"
      />

      {readyFileName ? (
        <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
          <div className="flex items-center gap-2.5 text-sm text-blue-950">
            <CheckCircle2 className="h-5 w-5 text-blue-700 shrink-0" />
            <div>
              <p className="font-semibold">{readyFileName}</p>
              <p className="text-xs text-blue-700">
                Scanned pages combined into PDF and ready for AI analysis.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPages([]);
              onClear();
            }}
            className="rounded-lg p-1.5 text-blue-800 hover:bg-blue-100 transition cursor-pointer"
            title="Remove scanned PDF"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-blue-700 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-900 hover:bg-blue-100 transition cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              {pages.length === 0
                ? "Snap Textbook Page (Camera)"
                : "Snap Another Page"}
              {pages.length > 0 && <Plus className="h-3.5 w-3.5" />}
            </button>

            {pages.length > 0 && (
              <button
                type="button"
                disabled={building}
                onClick={convertPagesToPdf}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition cursor-pointer"
              >
                {building ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Building PDF...
                  </>
                ) : (
                  <>
                    <FileText className="h-4 w-4" />
                    Combine {pages.length} Page{pages.length > 1 ? "s" : ""} to
                    PDF
                  </>
                )}
              </button>
            )}
          </div>

          <p className="text-xs text-slate-500">
            On mobile, this opens your rear camera directly. Capture 1 or more
            textbook pages, then combine them into a single PDF (max 5 MB).
          </p>

          {pages.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 pt-1">
              {pages.map((p, idx) => (
                <div
                  key={p.id}
                  className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[3/4]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.dataUrl}
                    alt={`Scanned page ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute bottom-1 left-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Page {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removePage(p.id)}
                    className="absolute top-1 right-1 rounded-full bg-red-600/90 p-1 text-white hover:bg-red-700 cursor-pointer"
                    title="Remove page"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {error && (
        <p className="text-xs font-medium text-red-600">{error}</p>
      )}
    </div>
  );
}
