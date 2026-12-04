"use client";

import { useState, useMemo, useEffect } from "react";
import {
  FileText,
  Image as ImageIcon,
  Layers,
  Download,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Filter,
} from "lucide-react";
import clsx from "clsx";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { api } from "@/lib/api";
import type { Project, GenerateJobStatus, ExportFormat } from "@/lib/types";

type ExportChoice = "zip_pdf" | "zip_png" | "combined_pdf";

export function GenerateDialog({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project: Project;
}) {
  const [format, setFormat] = useState<ExportChoice>("zip_pdf");
  const [filenameField, setFilenameField] = useState(project.csv_columns[0] || "");
  const [filterCol, setFilterCol] = useState("");
  const [filterValue, setFilterValue] = useState("");

  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<GenerateJobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!filenameField && project.csv_columns.length > 0) {
      setFilenameField(project.csv_columns[0]);
    }
  }, [project.csv_columns, filenameField]);

  const filterValues = useMemo(() => {
    if (!filterCol) return [];
    const set = new Set<string>();
    project.csv_rows.forEach((r) => {
      const v = String(r[filterCol] ?? "").trim();
      if (v) set.add(v);
    });
    return Array.from(set).sort();
  }, [filterCol, project.csv_rows]);

  const matchingIndices = useMemo(() => {
    if (!filterCol || !filterValue) return null;
    const indices: number[] = [];
    project.csv_rows.forEach((r, idx) => {
      if (String(r[filterCol] ?? "").trim() === filterValue) {
        indices.push(idx);
      }
    });
    return indices;
  }, [filterCol, filterValue, project.csv_rows]);

  const targetCount = matchingIndices !== null ? matchingIndices.length : project.csv_row_count;

  async function handleGenerate() {
    if (targetCount === 0) return;
    setRunning(true);
    setError(null);
    setStatus(null);
    try {
      let current = await api.generate(project.id, {
        format: format as ExportFormat,
        filename_field: filenameField || null,
        row_indices: matchingIndices,
        background: true,
      });
      setStatus(current);

      // Poll until completed or failed
      while (current.status === "queued" || current.status === "running") {
        await new Promise((r) => setTimeout(r, 400));
        current = await api.getJobStatus(project.id, current.job_id);
        setStatus(current);
      }
    } catch (e: any) {
      setError(e?.message || "Generation failed");
    } finally {
      setRunning(false);
    }
  }

  function handleReset() {
    setStatus(null);
    setError(null);
  }

  const isDone = status && (status.status === "completed" || status.status === "failed");
  const pct = status && status.total > 0 ? Math.round((status.completed / status.total) * 100) : 0;

  return (
    <Modal
      open={open}
      onClose={() => {
        if (running) return;
        handleReset();
        onClose();
      }}
      title="Generate certificates"
      subtitle={`${targetCount} participant${targetCount === 1 ? "" : "s"} selected for export`}
    >
      <div className="p-5 space-y-5">
        {!status ? (
          <>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-2 block">
                Export format
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <FormatOption
                  icon={FileText}
                  label="PDFs (ZIP)"
                  desc="One PDF per participant"
                  active={format === "zip_pdf"}
                  onClick={() => setFormat("zip_pdf")}
                />
                <FormatOption
                  icon={ImageIcon}
                  label="PNGs (ZIP)"
                  desc="High-res images for web"
                  active={format === "zip_png"}
                  onClick={() => setFormat("zip_png")}
                />
                <FormatOption
                  icon={Layers}
                  label="Print PDF"
                  desc="All pages in one PDF"
                  active={format === "combined_pdf"}
                  onClick={() => setFormat("combined_pdf")}
                />
              </div>
            </div>

            {format !== "combined_pdf" && (
              <div>
                <Select
                  label="Name files using"
                  value={filenameField}
                  onChange={setFilenameField}
                  options={project.csv_columns.map((c) => ({ value: c, label: c }))}
                />
                <p className="text-[11px] text-graphite-400 mt-1">
                  Each certificate saves as{" "}
                  <code className="font-mono text-copper-500">
                    {filenameField ? `{${filenameField}}` : "certificate_1"}.
                    {format === "zip_png" ? "png" : "pdf"}
                  </code>{" "}
                  inside one ZIP archive.
                </p>
              </div>
            )}

            {/* Optional Batch Filter */}
            {project.csv_columns.length > 0 && (
              <div className="p-3 bg-paper-100 border border-void-900/10 rounded-lg space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-graphite-500">
                  <Filter size={11} />
                  Filter batch (optional)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={filterCol}
                    onChange={(e) => {
                      setFilterCol(e.target.value);
                      setFilterValue("");
                    }}
                    className="px-2 py-1.5 text-xs bg-paper-50 border border-void-900/15 rounded-md outline-none"
                  >
                    <option value="">All participants ({project.csv_row_count})</option>
                    {project.csv_columns.map((c) => (
                      <option key={c} value={c}>
                        Where {c} = …
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterValue}
                    disabled={!filterCol}
                    onChange={(e) => setFilterValue(e.target.value)}
                    className="px-2 py-1.5 text-xs bg-paper-50 border border-void-900/15 rounded-md outline-none disabled:opacity-40"
                  >
                    <option value="">Select value…</option>
                    {filterValues.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 px-3 py-2.5 bg-danger-100 border border-danger-500/30 text-danger-600 text-sm rounded-md">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            <Button
              variant="stamp"
              size="lg"
              className="w-full"
              onClick={handleGenerate}
              disabled={running || targetCount === 0}
            >
              Generate {targetCount} certificate{targetCount === 1 ? "" : "s"}
            </Button>
          </>
        ) : !isDone ? (
          <div className="py-4 space-y-3">
            <div className="flex items-center justify-between text-sm font-medium text-void-900">
              <span className="inline-flex items-center gap-2">
                <Loader2 size={16} className="animate-spin text-rule-600" />
                Rendering certificates…
              </span>
              <span className="font-mono text-xs text-graphite-500">
                {status.completed} / {status.total} ({pct}%)
              </span>
            </div>
            <div className="w-full h-2.5 bg-paper-100 rounded-full overflow-hidden border border-void-900/10">
              <div
                className="h-full bg-rule-500 transition-all duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="animate-stamp-in">
            <div
              className={clsx(
                "flex items-center gap-3 px-4 py-3.5 rounded-lg border mb-4",
                status.failed === 0 && status.completed > 0
                  ? "bg-signal-100 border-signal-500/30 text-signal-600"
                  : "bg-copper-100 border-copper-500/30 text-copper-600"
              )}
            >
              <CheckCircle2 size={20} />
              <div>
                <div className="font-medium text-sm">
                  {status.completed} of {status.total} generated
                </div>
                {status.failed > 0 && (
                  <div className="text-xs mt-0.5">{status.failed} failed — see details below</div>
                )}
              </div>
            </div>

            {status.download_path && status.completed > 0 && (
              <a
                href={api.downloadUrl(project.id, status.job_id)}
                download
                className="flex items-center justify-center gap-2 w-full px-4 py-3 bg-void-900 text-paper-50 rounded-lg font-medium hover:bg-void-800 transition-colors mb-3"
              >
                <Download size={16} />
                {format === "combined_pdf" ? "Download Combined PDF" : "Download ZIP Archive"}
              </a>
            )}

            {status.errors.length > 0 && (
              <div className="mb-3 max-h-32 overflow-y-auto thin-scroll text-xs font-mono text-danger-600 bg-danger-100 rounded-md p-3 space-y-1">
                {status.errors.map((e, i) => (
                  <div key={i}>{e}</div>
                ))}
              </div>
            )}

            <Button variant="ghost" size="sm" className="w-full" onClick={handleReset}>
              Generate again
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function FormatOption({
  icon: Icon,
  label,
  desc,
  active,
  onClick,
}: {
  icon: typeof FileText;
  label: string;
  desc: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "flex flex-col items-start gap-1 p-3 rounded-lg border text-left transition-colors",
        active
          ? "border-rule-500 bg-rule-50 ring-1 ring-rule-500"
          : "border-void-900/12 hover:border-void-900/25"
      )}
    >
      <Icon size={16} className={active ? "text-rule-600" : "text-graphite-500"} />
      <span className="text-sm font-medium text-void-900">{label}</span>
      <span className="text-[11px] text-graphite-400">{desc}</span>
    </button>
  );
}
