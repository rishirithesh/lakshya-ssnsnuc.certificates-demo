"use client";

import { useRef, useState } from "react";
import { UploadCloud, CheckCircle2, AlertTriangle, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { CsvImportResult, Project } from "@/lib/types";

export function CsvPanel({
  open,
  onClose,
  project,
  onUpload,
  onClear,
}: {
  open: boolean;
  onClose: () => void;
  project: Project;
  onUpload: (file: File) => Promise<CsvImportResult>;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<CsvImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasData = project.csv_row_count > 0;

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);
    try {
      const res = await onUpload(file);
      setResult(res);
    } catch (e: any) {
      setError(e?.message || "Could not import CSV");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Participant data"
      subtitle="Column headers map to {{placeholders}} automatically"
      width="lg"
    >
      <div className="p-5">
        {!hasData ? (
          <div className="border-2 border-dashed border-void-900/20 rounded-lg p-8 text-center">
            <UploadCloud size={22} className="mx-auto mb-3 text-graphite-400" />
            <p className="text-sm text-graphite-500 mb-4 max-w-sm mx-auto">
              Upload a CSV with one row per participant. Column names like{" "}
              <code className="font-mono text-copper-500">Name</code> become{" "}
              <code className="font-mono text-copper-500">{"{{name}}"}</code> automatically.
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
            <Button variant="primary" onClick={() => inputRef.current?.click()} disabled={uploading}>
              {uploading ? "Importing…" : "Choose CSV file"}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between px-4 py-3 bg-signal-100 border border-signal-500/30 rounded-md">
              <div className="flex items-center gap-2 text-signal-600 text-sm font-medium">
                <CheckCircle2 size={16} />
                {project.csv_filename} · {project.csv_row_count} rows imported
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                    e.target.value = "";
                  }}
                />
                <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                  Replace
                </Button>
                <Button variant="ghost" size="sm" onClick={onClear}>
                  <Trash2 size={13} />
                </Button>
              </div>
            </div>

            {result && result.unmapped_placeholders.length > 0 && (
              <div className="flex items-start gap-2 px-4 py-3 bg-copper-100 border border-copper-500/30 rounded-md text-sm text-copper-600">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium">
                    {result.unmapped_placeholders.length} placeholder(s) in your design have no
                    matching column:
                  </div>
                  <div className="font-mono text-xs mt-1">
                    {result.unmapped_placeholders.map((p) => `{{${p}}}`).join(", ")}
                  </div>
                </div>
              </div>
            )}

            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-2">
                Columns detected
              </div>
              <div className="flex flex-wrap gap-1.5">
                {project.csv_columns.map((c) => (
                  <span
                    key={c}
                    className="px-2 py-1 text-[11px] font-mono bg-rule-50 text-rule-600 border border-rule-500/25 rounded"
                  >
                    {`{{${c}}}`}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-2">
                Preview (first 5 rows)
              </div>
              <div className="overflow-x-auto border border-void-900/10 rounded-md">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-paper-100 border-b border-void-900/10">
                      {project.csv_columns.map((c) => (
                        <th
                          key={c}
                          className="text-left px-3 py-2 font-mono font-medium text-graphite-500 whitespace-nowrap"
                        >
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {project.csv_rows.slice(0, 5).map((row, i) => (
                      <tr key={i} className="border-b border-void-900/5 last:border-0">
                        {project.csv_columns.map((c) => (
                          <td key={c} className="px-3 py-2 text-void-900 whitespace-nowrap">
                            {row[c]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3 px-3 py-2 bg-danger-100 border border-danger-500/30 text-danger-600 text-xs rounded-md">
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}
