"use client";

import { useRef, useState, useMemo } from "react";
import {
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  FileSpreadsheet,
  Download,
  Wand2,
  Search,
  Plus,
  Pencil,
  Check,
  X,
  Eye,
} from "lucide-react";
import clsx from "clsx";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import type { CsvImportResult, Project } from "@/lib/types";

export function CsvPanel({
  open,
  onClose,
  project,
  onUpload,
  onSwitchSheet,
  onLoadSample,
  onClear,
  onProjectUpdated,
  onPreviewRow,
}: {
  open: boolean;
  onClose: () => void;
  project: Project;
  onUpload: (file: File) => Promise<CsvImportResult>;
  onSwitchSheet: (sheetName: string) => Promise<CsvImportResult>;
  onLoadSample: () => Promise<CsvImportResult>;
  onClear: () => void;
  onProjectUpdated: (updated: Project) => void;
  onPreviewRow: (rowIndex: number) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<CsvImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 10;

  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<Record<string, string>>({});
  const [addingRow, setAddingRow] = useState(false);
  const [newRowDraft, setNewRowDraft] = useState<Record<string, string>>({});
  const [rowBusy, setRowBusy] = useState(false);

  const hasData = project.csv_row_count > 0;

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);
    try {
      const res = await onUpload(file);
      setResult(res);
      setPage(0);
      setEditingIdx(null);
    } catch (e: any) {
      setError(e?.message || "Could not import file");
    } finally {
      setUploading(false);
    }
  }

  async function handleSheetChange(sheetName: string) {
    setUploading(true);
    setError(null);
    try {
      const res = await onSwitchSheet(sheetName);
      setResult(res);
      setPage(0);
    } catch (e: any) {
      setError(e?.message || "Could not switch sheet");
    } finally {
      setUploading(false);
    }
  }

  async function handleSample() {
    setUploading(true);
    setError(null);
    try {
      const res = await onLoadSample();
      setResult(res);
      setPage(0);
    } catch (e: any) {
      setError(e?.message || "Could not load sample data");
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveEdit(rowIdx: number) {
    setRowBusy(true);
    setError(null);
    try {
      const updated = await api.updateCsvRow(project.id, rowIdx, editDraft);
      onProjectUpdated(updated);
      setEditingIdx(null);
    } catch (e: any) {
      setError(e?.message || "Could not update row");
    } finally {
      setRowBusy(false);
    }
  }

  async function handleAddRow() {
    setRowBusy(true);
    setError(null);
    try {
      const updated = await api.addCsvRow(project.id, newRowDraft);
      onProjectUpdated(updated);
      setAddingRow(false);
      setNewRowDraft({});
    } catch (e: any) {
      setError(e?.message || "Could not add row");
    } finally {
      setRowBusy(false);
    }
  }

  async function handleDeleteRow(rowIdx: number) {
    setRowBusy(true);
    setError(null);
    try {
      const updated = await api.deleteCsvRow(project.id, rowIdx);
      onProjectUpdated(updated);
    } catch (e: any) {
      setError(e?.message || "Could not delete row");
    } finally {
      setRowBusy(false);
    }
  }

  const filteredRows = useMemo(() => {
    const indexed = project.csv_rows.map((row, index) => ({ index, row }));
    const q = search.trim().toLowerCase();
    if (!q) return indexed;
    return indexed.filter(({ row }) =>
      Object.values(row).some((v) => String(v).toLowerCase().includes(q))
    );
  }, [project.csv_rows, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visibleRows = filteredRows.slice(safePage * pageSize, (safePage + 1) * pageSize);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Participant Excel / CSV Data"
      subtitle="Upload an .xlsx, .xls, or .csv sheet — column headers map to {{placeholders}} automatically"
      width="xl"
    >
      <div className="p-5 space-y-4">
        {!hasData ? (
          <div className="space-y-4">
            <div
              className={clsx(
                "border-2 border-dashed rounded-lg p-8 text-center transition-colors",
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
                const f = e.dataTransfer.files?.[0];
                if (f) handleFile(f);
              }}
            >
              <UploadCloud size={24} className="mx-auto mb-3 text-graphite-400" />
              <p className="text-sm text-graphite-500 mb-4 max-w-md mx-auto">
                Drop your <strong>Excel (.xlsx / .xls)</strong> or <strong>CSV</strong> sheet here.
                Column names like <code className="font-mono text-copper-500">Full Name</code> become{" "}
                <code className="font-mono text-copper-500">{"{{full_name}}"}</code> automatically.
              </p>
              <input
                ref={inputRef}
                type="file"
                accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                  e.target.value = "";
                }}
              />
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button variant="primary" onClick={() => inputRef.current?.click()} disabled={uploading}>
                  <FileSpreadsheet size={15} />
                  {uploading ? "Importing…" : "Choose Excel / CSV file"}
                </Button>
                <Button variant="secondary" onClick={handleSample} disabled={uploading}>
                  <Wand2 size={14} />
                  Load sample participants
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-paper-100 border border-void-900/10 rounded-lg text-xs text-graphite-500">
              <span>Need a blank sheet matching the fields on your certificate?</span>
              <div className="flex items-center gap-2">
                <a
                  href={api.dataTemplateUrl(project.id, "xlsx")}
                  download
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-paper-50 border border-void-900/15 hover:border-rule-500 text-void-900 font-mono"
                >
                  <Download size={12} />
                  Download .xlsx template
                </a>
                <a
                  href={api.dataTemplateUrl(project.id, "csv")}
                  download
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-paper-50 border border-void-900/15 hover:border-rule-500 text-void-900 font-mono"
                >
                  <Download size={12} />
                  .csv
                </a>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Status + actions bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-signal-100 border border-signal-500/30 rounded-md">
              <div className="flex items-center gap-2 text-signal-600 text-sm font-medium">
                <CheckCircle2 size={16} />
                <span>
                  {project.csv_filename} · {project.csv_row_count} participant
                  {project.csv_row_count === 1 ? "" : "s"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {result && result.sheet_names.length > 1 && (
                  <select
                    value={result.selected_sheet || result.sheet_names[0]}
                    onChange={(e) => handleSheetChange(e.target.value)}
                    disabled={uploading}
                    className="px-2 py-1 text-xs font-mono bg-paper-50 border border-signal-500/40 rounded text-void-900"
                    title="Switch Excel worksheet"
                  >
                    {result.sheet_names.map((s) => (
                      <option key={s} value={s}>
                        Sheet: {s}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  ref={inputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                    e.target.value = "";
                  }}
                />
                <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                  Replace file
                </Button>
                <a
                  href={api.dataTemplateUrl(project.id, "xlsx")}
                  download
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-paper-50 border border-void-900/15 hover:border-void-900/30 text-void-900"
                >
                  <Download size={12} />
                  .xlsx template
                </a>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setResult(null);
                    onClear();
                  }}
                  title="Clear all participant data"
                >
                  <Trash2 size={13} />
                </Button>
              </div>
            </div>

            {result && result.unmapped_placeholders.length > 0 && (
              <div className="flex items-start gap-2 px-4 py-3 bg-copper-100 border border-copper-500/30 rounded-md text-sm text-copper-600">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium">
                    {result.unmapped_placeholders.length} placeholder(s) on your certificate have no
                    matching column:
                  </div>
                  <div className="font-mono text-xs mt-1">
                    {result.unmapped_placeholders.map((p) => `{{${p}}}`).join(", ")}
                  </div>
                </div>
              </div>
            )}

            {/* Columns detected */}
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-2">
                Mapped placeholders ({project.csv_columns.length} columns)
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

            {/* Search + Add participant */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="relative w-full sm:w-64">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-graphite-400"
                />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Search participants…"
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-paper-100 border border-void-900/15 rounded-md outline-none focus:border-rule-500"
                />
              </div>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const empty: Record<string, string> = {};
                  project.csv_columns.forEach((c) => (empty[c] = ""));
                  setNewRowDraft(empty);
                  setAddingRow(true);
                }}
              >
                <Plus size={13} />
                Add participant
              </Button>
            </div>

            {addingRow && (
              <div className="p-3 bg-paper-100 border border-rule-500/30 rounded-md space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-rule-600">
                  New participant row
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {project.csv_columns.map((c) => (
                    <input
                      key={c}
                      value={newRowDraft[c] || ""}
                      onChange={(e) =>
                        setNewRowDraft((prev) => ({ ...prev, [c]: e.target.value }))
                      }
                      placeholder={c}
                      className="px-2 py-1.5 text-xs bg-paper-50 border border-void-900/15 rounded outline-none focus:border-rule-500"
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="primary" size="sm" onClick={handleAddRow} disabled={rowBusy}>
                    <Check size={12} /> Save row
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setAddingRow(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Full paginated table */}
            <div className="overflow-x-auto border border-void-900/10 rounded-md">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-paper-100 border-b border-void-900/10">
                    <th className="text-left px-2.5 py-2 font-mono text-graphite-400 w-10">#</th>
                    {project.csv_columns.map((c) => (
                      <th
                        key={c}
                        className="text-left px-3 py-2 font-mono font-medium text-graphite-500 whitespace-nowrap"
                      >
                        {c}
                      </th>
                    ))}
                    <th className="text-right px-2.5 py-2 font-mono text-graphite-400 w-24">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map(({ index, row }) => {
                    const isEditing = editingIdx === index;
                    return (
                      <tr key={index} className="border-b border-void-900/5 last:border-0 hover:bg-paper-100/60">
                        <td className="px-2.5 py-2 font-mono text-graphite-400">{index + 1}</td>
                        {project.csv_columns.map((c) => (
                          <td key={c} className="px-3 py-2 text-void-900 whitespace-nowrap">
                            {isEditing ? (
                              <input
                                value={editDraft[c] ?? ""}
                                onChange={(e) =>
                                  setEditDraft((prev) => ({ ...prev, [c]: e.target.value }))
                                }
                                className="px-1.5 py-1 text-xs bg-paper-50 border border-rule-500 rounded w-full min-w-[90px] outline-none"
                              />
                            ) : (
                              row[c]
                            )}
                          </td>
                        ))}
                        <td className="px-2.5 py-2 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => handleSaveEdit(index)}
                                className="p-1 rounded text-signal-600 hover:bg-signal-100"
                                title="Save"
                              >
                                <Check size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingIdx(null)}
                                className="p-1 rounded text-graphite-400 hover:bg-void-900/5"
                                title="Cancel"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onPreviewRow(index)}
                                className="p-1 rounded text-graphite-400 hover:text-rule-600 hover:bg-rule-50"
                                title="Preview this certificate"
                              >
                                <Eye size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditDraft({ ...row });
                                  setEditingIdx(index);
                                }}
                                className="p-1 rounded text-graphite-400 hover:text-void-900 hover:bg-void-900/5"
                                title="Edit row"
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => handleDeleteRow(index)}
                                className="p-1 rounded text-graphite-400 hover:text-danger-600 hover:bg-danger-100"
                                title="Delete row"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs font-mono text-graphite-500">
                <span>
                  Showing {safePage * pageSize + 1}–
                  {Math.min((safePage + 1) * pageSize, filteredRows.length)} of {filteredRows.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={safePage === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Prev
                  </Button>
                  <span className="px-2">
                    {safePage + 1} / {totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={safePage >= totalPages - 1}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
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
