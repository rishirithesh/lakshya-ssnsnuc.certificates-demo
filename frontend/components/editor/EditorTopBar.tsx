"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Undo2, Redo2, Users, Eye, Sparkles, Check, Loader2 } from "lucide-react";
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
  csvRowCount,
  onOpenCsv,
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
  csvRowCount: number;
  onOpenCsv: () => void;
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
      <div className="flex items-center gap-3 min-w-0">
        <Link
          href="/"
          className="w-8 h-8 shrink-0 rounded-md flex items-center justify-center text-graphite-500 hover:bg-void-900/5 hover:text-void-900 transition-colors"
          title="Back to projects"
        >
          <ArrowLeft size={16} />
        </Link>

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
            title="Undo"
          >
            <Undo2 size={14} />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className="w-7 h-7 rounded-md flex items-center justify-center text-graphite-500 hover:bg-void-900/5 hover:text-void-900 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
            title="Redo"
          >
            <Redo2 size={14} />
          </button>
        </div>

        <div className="hidden md:flex items-center gap-1.5 pl-2 text-[11px] font-mono text-graphite-400">
          {saving ? (
            <>
              <Loader2 size={11} className="animate-spin" /> saving
            </>
          ) : dirty ? (
            <>unsaved</>
          ) : (
            <>
              <Check size={11} className="text-signal-500" /> saved
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onOpenCsv}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm text-graphite-600 hover:bg-void-900/5 transition-colors font-mono"
        >
          <Users size={14} />
          {csvRowCount > 0 ? `${csvRowCount} participants` : "Import CSV"}
        </button>
        <Button variant="secondary" size="sm" onClick={onOpenPreview} disabled={!hasTemplate}>
          <Eye size={14} />
          Preview
        </Button>
        <Button variant="stamp" size="sm" onClick={onOpenGenerate} disabled={!hasTemplate || csvRowCount === 0}>
          <Sparkles size={14} />
          Generate
        </Button>
      </div>
    </header>
  );
}
