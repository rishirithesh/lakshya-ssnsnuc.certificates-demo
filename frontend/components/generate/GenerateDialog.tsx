"use client";

import { useState } from "react";
import { FileText, Image as ImageIcon, Download, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import clsx from "clsx";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { api } from "@/lib/api";
import type { Project, GenerateJobStatus, ExportFormat } from "@/lib/types";

export function GenerateDialog({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project: Project;
}) {
  const [format, setFormat] = useState<"pdf" | "png">("pdf");
  const [filenameField, setFilenameField] = useState(project.csv_columns[0] || "");
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<GenerateJobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setRunning(true);
    setError(null);
    setStatus(null);
    try {
      const exportFormat: ExportFormat = format === "pdf" ? "zip_pdf" : "zip_png";
      const result = await api.generate(project.id, {
        format: exportFormat,
        filename_field: filenameField || null,
      });
      setStatus(result);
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

  return (
    <Modal
      open={open}
      onClose={() => {
        handleReset();
        onClose();
      }}
      title="Generate certificates"
      subtitle={`${project.csv_row_count} participants will be rendered`}
    >
      <div className="p-5 space-y-5">
        {!status ? (
          <>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-2 block">
                File format
              </span>
              <div className="grid grid-cols-2 gap-2">
                <FormatOption
                  icon={FileText}
                  label="PDF"
                  desc="Print-ready, one page each"
                  active={format === "pdf"}
                  onClick={() => setFormat("pdf")}
                />
                <FormatOption
                  icon={ImageIcon}
                  label="PNG"
                  desc="Image, for web / social"
                  active={format === "png"}
                  onClick={() => setFormat("png")}
                />
              </div>
            </div>

            <Select
              label="Name files using"
              value={filenameField}
              onChange={setFilenameField}
              options={project.csv_columns.map((c) => ({ value: c, label: c }))}
            />
            <p className="text-[11px] text-graphite-400 -mt-3">
              Each certificate downloads as{" "}
              <code className="font-mono text-copper-500">
                {filenameField ? `{${filenameField}}.${format}` : `certificate_1.${format}`}
              </code>{" "}
              inside one ZIP archive.
            </p>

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
              disabled={running}
            >
              {running ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Generating {project.csv_row_count} certificates…
                </>
              ) : (
                <>Generate {project.csv_row_count} certificates</>
              )}
            </Button>
          </>
        ) : (
          <div className="animate-stamp-in">
            <div
              className={clsx(
                "flex items-center gap-3 px-4 py-3.5 rounded-lg border mb-4",
                status.failed === 0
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
                Download ZIP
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
