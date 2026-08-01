"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

const DEFAULT_SUGGESTIONS = ["name", "event", "college", "department", "position", "date"];

export function PlaceholderPicker({
  columns,
  onInsert,
}: {
  columns: string[];
  onInsert: (token: string) => void;
}) {
  const [customOpen, setCustomOpen] = useState(false);
  const [customValue, setCustomValue] = useState("");

  // Prefer real CSV columns once imported; fall back to common suggestions
  // from the PRD's example placeholders so design can start before import.
  const chips = columns.length > 0 ? columns : DEFAULT_SUGGESTIONS;

  return (
    <div className="mt-2">
      <div className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-1.5">
        {columns.length > 0 ? "Insert from CSV" : "Common fields"}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {chips.map((col) => (
          <button
            key={col}
            onClick={() => onInsert(`{{${col}}}`)}
            className="px-2 py-1 text-[11px] font-mono bg-rule-50 text-rule-600 border border-rule-500/25 rounded hover:bg-rule-100 hover:border-rule-500/50 transition-colors"
          >
            {`{{${col}}}`}
          </button>
        ))}
        {!customOpen ? (
          <button
            onClick={() => setCustomOpen(true)}
            className="px-2 py-1 text-[11px] font-mono text-graphite-400 border border-dashed border-void-900/20 rounded hover:border-void-900/40 hover:text-graphite-600 transition-colors inline-flex items-center gap-1"
          >
            <Plus size={10} />
            custom
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = customValue.trim().replace(/[^a-zA-Z0-9_]/g, "_");
              if (clean) onInsert(`{{${clean}}}`);
              setCustomValue("");
              setCustomOpen(false);
            }}
            className="inline-flex"
          >
            <input
              autoFocus
              value={customValue}
              onChange={(e) => setCustomValue(e.target.value)}
              onBlur={() => setCustomOpen(false)}
              placeholder="field_name"
              className="px-1.5 py-1 text-[11px] font-mono w-24 border border-rule-500 rounded outline-none"
            />
          </form>
        )}
      </div>
      {columns.length === 0 && (
        <p className="text-[11px] text-graphite-400 mt-1.5">
          These are suggestions — import your CSV and column names will appear here
          automatically.
        </p>
      )}
    </div>
  );
}
