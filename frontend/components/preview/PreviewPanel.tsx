"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import type { Project } from "@/lib/types";

export function PreviewPanel({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project: Project;
}) {
  const [rowIndex, setRowIndex] = useState(0);
  const hasCsv = project.csv_row_count > 0;
  const total = project.csv_row_count;

  const imgUrl = hasCsv
    ? api.previewUrl(project.id, rowIndex)
    : api.previewBlankUrl(project.id);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Preview"
      subtitle={
        hasCsv
          ? `Participant ${rowIndex + 1} of ${total}`
          : "Showing placeholder tokens — import a CSV to preview real data"
      }
      width="xl"
    >
      <div className="p-5">
        <div className="reg-mark relative bg-paper-100 bg-grid-paper bg-grid-sm rounded-lg p-6 flex items-center justify-center min-h-[300px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={imgUrl}
            src={imgUrl}
            alt="Certificate preview"
            className="max-w-full max-h-[55vh] shadow-canvas rounded-sm"
          />
        </div>

        {hasCsv && total > 1 && (
          <div className="flex items-center justify-center gap-3 mt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRowIndex((i) => Math.max(0, i - 1))}
              disabled={rowIndex === 0}
            >
              <ChevronLeft size={14} />
              Prev
            </Button>
            <span className="text-xs font-mono text-graphite-500 w-16 text-center">
              {rowIndex + 1} / {total}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRowIndex((i) => Math.min(total - 1, i + 1))}
              disabled={rowIndex === total - 1}
            >
              Next
              <ChevronRight size={14} />
            </Button>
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
