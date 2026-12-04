"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  FileSpreadsheet,
  Eye,
  Sparkles,
  Check,
  Loader2,
  Image as ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/Button";

export function EditorTopBar({
  projectName,
  onRename,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  saving,
  dirty,
  onSaveNow,
  csvRowCount,
  onOpenCsv,
  onOpenTemplateChange,
  onOpenPreview,
  onOpenGenerate,
  hasTemplate,
}: {
  projectName: string;
  onRename: (name: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  saving: boolean;
  dirty: boolean;
  onSaveNow: () => void;
  csvRowCount: number;
  onOpenCsv: () => void;
  onOpenTemplateChange: () => void;
  onOpenPreview: () => void;
  onOpenGenerate: () => void;
  hasTemplate: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(projectName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setDraft(projectName), [projectName]);
  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  return (
    <header className="h-14 shrink-0 flex items-center justify-between px-3 border-b border-void-900/10 bg-paper-50">
      <div className="flex items-center gap-2.5 min-w-0">
        <Link
          href="/"
          className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-void-900/5 transition-colors shrink-0"
          title="Back to SSN Lakshya Studio"
        >
          <ArrowLeft size={15} className="text-graphite-500" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/lakshya-logo.png"
            alt="SSN Lakshya"
            className="h-6 w-auto object-contain hidden sm:block"
          />
        </Link>

        <div className="h-5 w-px bg-void-900/10 shrink-0" />

        {editing ? (
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              setEditing(false);
              if (draft.trim() && draft !== projectName) onRename(draft.trim());
              else setDraft(projectName);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") {
                setDraft(projectName);
                setEditing(false);
              }
            }}
            className="font-display font-semibold text-void-900 bg-transparent border-b border-rule-500 outline-none px-0.5 min-w-0"
          />
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="font-display font-semibold text-void-900 truncate hover:text-rule-600 transition-colors text-left"
            title="Click to rename"
          >
            {projectName}
          </button>
        )}

        <div className="hidden sm:flex items-center gap-1 pl-2 border-l border-void-900/10">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="w-7 h-7 rounded-md flex items-center justify-center text-graphite-500 hover:bg-void-900/5 hover:text-void-900 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={14} />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className="w-7 h-7 rounded-md flex items-center justify-center text-graphite-500 hover:bg-void-900/5 hover:text-void-900 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 size={14} />
          </button>
        </div>

        <button
          type="button"
          onClick={onSaveNow}
          disabled={saving || !dirty}
          className="hidden md:inline-flex items-center gap-1.5 pl-2 text-[11px] font-mono text-graphite-400 hover:text-void-900 disabled:hover:text-graphite-400 transition-colors"
          title={dirty ? "Click to save now (Ctrl+S)" : "All changes saved"}
        >
          {saving ? (
            <>
              <Loader2 size={11} className="animate-spin" /> saving
            </>
          ) : dirty ? (
            <span className="text-copper-500">unsaved · save</span>
          ) : (
            <>
              <Check size={11} className="text-signal-500" /> saved
            </>
          )}
        </button>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {hasTemplate && (
          <button
            type="button"
            onClick={onOpenTemplateChange}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-graphite-600 hover:bg-void-900/5 transition-colors font-mono"
            title="Change or replace background template"
          >
            <ImageIcon size={13} />
            Template
          </button>
        )}
        <button
          type="button"
          onClick={onOpenCsv}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm text-graphite-600 hover:bg-void-900/5 border border-void-900/10 transition-colors font-mono"
        >
          <FileSpreadsheet size={14} className="text-signal-600" />
          {csvRowCount > 0 ? `${csvRowCount} participants` : "Excel / CSV"}
        </button>
        <Button variant="secondary" size="sm" onClick={onOpenPreview} disabled={!hasTemplate}>
          <Eye size={14} />
          <span className="hidden sm:inline">Preview</span>
        </Button>
        <Button
          variant="stamp"
          size="sm"
          onClick={onOpenGenerate}
          disabled={!hasTemplate || csvRowCount === 0}
        >
          <Sparkles size={14} />
          Generate
        </Button>
      </div>
    </header>
  );
}
