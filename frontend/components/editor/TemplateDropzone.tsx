"use client";

import { useState, useCallback, useRef } from "react";
import { UploadCloud, FileImage, FileText } from "lucide-react";
import clsx from "clsx";
import { RegCorners } from "@/components/ui/Field";

export function TemplateDropzone({
  onUpload,
  uploading,
  error,
}: {
  onUpload: (file: File) => void;
  uploading: boolean;
  error: string | null;
}) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      const file = files?.[0];
      if (file) onUpload(file);
    },
    [onUpload]
  );

  return (
    <div className="flex-1 flex items-center justify-center bg-paper-100 bg-grid-paper bg-grid-sm p-8">
      <div
        className={clsx(
          "reg-mark relative w-full max-w-xl border-2 border-dashed rounded-xl p-10 text-center transition-colors bg-paper-50",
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
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-void-900/5 flex items-center justify-center">
          <UploadCloud size={24} className="text-graphite-500" />
        </div>
        <h2 className="font-display text-xl font-semibold text-void-900 mb-2">
          Upload your certificate template
        </h2>
        <p className="text-sm text-graphite-500 mb-6 max-w-sm mx-auto leading-relaxed">
          This becomes the background of every certificate. Drop a PNG, JPG, or PDF —
          you'll place text and image fields on top of it next.
        </p>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,application/pdf"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <button
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-void-900 text-paper-50 rounded-lg font-medium hover:bg-void-800 transition-colors disabled:opacity-50"
        >
          {uploading ? "Uploading…" : "Choose a file"}
        </button>

        <div className="flex items-center justify-center gap-4 mt-6 text-[11px] font-mono text-graphite-400">
          <span className="inline-flex items-center gap-1">
            <FileImage size={12} /> PNG / JPG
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
    </div>
  );
}
