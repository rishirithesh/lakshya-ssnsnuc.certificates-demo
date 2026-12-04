"use client";

import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Download, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import type { Project } from "@/lib/types";

export function PreviewPanel({
  open,
  onClose,
  project,
  initialRowIndex = 0,
}: {
  open: boolean;
  onClose: () => void;
  project: Project;
  initialRowIndex?: number;
}) {
  const [rowIndex, setRowIndex] = useState(initialRowIndex);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      const clamped = Math.max(0, Math.min(initialRowIndex, Math.max(0, project.csv_row_count - 1)));
      setRowIndex(clamped);
      setLoading(true);
    }
  }, [open, initialRowIndex, project.csv_row_count]);

  const hasCsv = project.csv_row_count > 0;
  const total = project.csv_row_count;
  const primaryCol = project.csv_columns[0];

  const imgUrl = hasCsv
    ? api.previewUrl(project.id, rowIndex)
    : api.previewBlankUrl(project.id);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Certificate Preview"
      subtitle={
        hasCsv
          ? `Participant ${rowIndex + 1} of ${total}`
          : "Showing placeholder tokens — import an Excel or CSV sheet to preview real data"
      }
      width="xl"
    >
      <div className="p-5">
        <div className="reg-mark relative bg-paper-100 bg-grid-paper bg-grid-sm rounded-lg p-6 flex items-center justify-center min-h-[320px]">
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-paper-100/70 z-10 rounded-lg">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-paper-50 rounded-md shadow text-xs font-mono text-graphite-500">
                <Loader2 size={14} className="animate-spin" />
                Rendering preview…
              </div>
            </div>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={imgUrl}
            src={imgUrl}
            alt="Certificate preview"
            onLoad={() => setLoading(false)}
            onError={() => setLoading(false)}
            className="max-w-full max-h-[55vh] shadow-canvas rounded-sm"
          />
        </div>

        {hasCsv && (
          <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
            <div className="flex items-center gap-2">
              {total > 1 && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setLoading(true);
                      setRowIndex((i) => Math.max(0, i - 1));
                    }}
                    disabled={rowIndex === 0}
                  >
                    <ChevronLeft size={14} />
                    Prev
                  </Button>
                  <select
                    value={rowIndex}
                    onChange={(e) => {
                      setLoading(true);
                      setRowIndex(Number(e.target.value));
                    }}
                    className="px-2 py-1.5 text-xs font-mono bg-paper-50 border border-void-900/15 rounded-md max-w-[200px]"
                  >
                    {project.csv_rows.map((r, i) => (
                      <option key={i} value={i}>
                        #{i + 1} {primaryCol ? `· ${r[primaryCol] || "Row"}` : ""}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setLoading(true);
                      setRowIndex((i) => Math.min(total - 1, i + 1));
                    }}
                    disabled={rowIndex === total - 1}
                  >
                    Next
                    <ChevronRight size={14} />
                  </Button>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <a
                href={api.exportSingleUrl(project.id, rowIndex, "png", primaryCol)}
                download
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-paper-50 border border-void-900/15 hover:border-void-900/30 text-void-900"
              >
                <Download size={13} />
                Download PNG
              </a>
              <a
                href={api.exportSingleUrl(project.id, rowIndex, "pdf", primaryCol)}
                download
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-void-900 text-paper-50 hover:bg-void-800"
              >
                <Download size={13} />
                Download PDF
              </a>
            </div>
          </div>
        )}

        {hasCsv && (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {project.csv_columns.slice(0, 6).map((c) => (
              <div key={c} className="px-3 py-2 bg-paper-100 rounded-md">
                <div className="text-[9px] font-mono uppercase tracking-wider text-graphite-400">
                  {c}
                </div>
                <div className="text-sm text-void-900 truncate">
                  {project.csv_rows[rowIndex]?.[c]}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
