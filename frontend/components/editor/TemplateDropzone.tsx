"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { UploadCloud, FileImage, FileText, Sparkles, Loader2 } from "lucide-react";
import clsx from "clsx";
import { api } from "@/lib/api";
import type { StarterTemplate } from "@/lib/types";
import { RegCorners } from "@/components/ui/Field";

export function TemplateDropzone({
  onUpload,
  onPickStarter,
  uploading,
  error,
}: {
  onUpload: (file: File) => void;
  onPickStarter?: (templateId: string) => Promise<void>;
  uploading: boolean;
  error: string | null;
}) {
  const [dragOver, setDragOver] = useState(false);
  const [starters, setStarters] = useState<StarterTemplate[]>([]);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api
      .listStarterTemplates()
      .then(setStarters)
      .catch(() => {});
  }, []);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      const file = files?.[0];
      if (file) onUpload(file);
    },
    [onUpload]
  );

  async function handleStarterClick(id: string) {
    if (!onPickStarter) return;
    setPickingId(id);
    try {
      await onPickStarter(id);
    } finally {
      setPickingId(null);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto thin-scroll bg-paper-100 bg-grid-paper bg-grid-sm p-6 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Upload Dropzone */}
        <div
          className={clsx(
            "reg-mark relative w-full border-2 border-dashed rounded-xl p-8 sm:p-10 text-center transition-colors bg-paper-50",
            dragOver ? "border-rule-500 bg-rule-50" : "border-void-900/20"
          )}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
        >
          <RegCorners className="text-void-900/25 scale-110" />
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-void-900/5 flex items-center justify-center">
            <UploadCloud size={24} className="text-graphite-500" />
          </div>
          <h2 className="font-display text-xl font-semibold text-void-900 mb-2">
            Upload your certificate template
          </h2>
          <p className="text-sm text-graphite-500 mb-6 max-w-md mx-auto leading-relaxed">
            This becomes the background of every certificate. Drop a PNG, JPG, WEBP, or PDF —
            you&apos;ll place dynamic text, signatures, and logos on top next.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <button
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-void-900 text-paper-50 rounded-lg font-medium hover:bg-void-800 transition-colors disabled:opacity-50"
          >
            {uploading ? "Uploading…" : "Choose a template file"}
          </button>

          <div className="flex items-center justify-center gap-4 mt-5 text-[11px] font-mono text-graphite-400">
            <span className="inline-flex items-center gap-1">
              <FileImage size={12} /> PNG / JPG / WEBP
            </span>
            <span className="inline-flex items-center gap-1">
              <FileText size={12} /> PDF
            </span>
          </div>

          {error && (
            <div className="mt-5 px-3 py-2 bg-danger-100 border border-danger-500/30 text-danger-600 text-xs rounded-md">
              {error}
            </div>
          )}
        </div>

        {/* Built-in Starter Templates */}
        {starters.length > 0 && onPickStarter && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Sparkles size={14} className="text-copper-500" />
              <h3 className="font-display font-semibold text-void-900 text-base">
                Or start with a ready-made SSN Lakshya template
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {starters.map((tpl) => {
                const isPicking = pickingId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={uploading || pickingId !== null}
                    onClick={() => handleStarterClick(tpl.id)}
                    className="group text-left bg-paper-50 border border-void-900/12 rounded-lg overflow-hidden hover:border-rule-500 hover:shadow-panel transition-all disabled:opacity-60"
                  >
                    <div className="aspect-[1600/1131] bg-paper-100 relative overflow-hidden border-b border-void-900/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={tpl.thumbnail_url}
                        alt={tpl.name}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                      />
                      {isPicking && (
                        <div className="absolute inset-0 bg-void-950/40 flex items-center justify-center text-white">
                          <Loader2 size={20} className="animate-spin" />
                        </div>
                      )}
                    </div>
                    <div className="p-3">
                      <div className="font-display font-medium text-sm text-void-900 group-hover:text-rule-600">
                        {tpl.name}
                      </div>
                      <div className="text-xs text-graphite-500 mt-0.5 line-clamp-2">
                        {tpl.description}
                      </div>
                      <div className="text-[10px] font-mono text-graphite-400 mt-2">
                        {tpl.width_px} × {tpl.height_px}px
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
