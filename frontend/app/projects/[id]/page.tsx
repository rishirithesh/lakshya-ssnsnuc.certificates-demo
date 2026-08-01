"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams } from "next/navigation";
import { useEditorStore } from "@/lib/store";
import { api, ApiError } from "@/lib/api";
import { newElementDefaults } from "@/lib/types";
import type { CanvasElement, ElementType, CsvImportResult } from "@/lib/types";

import { EditorTopBar } from "@/components/editor/EditorTopBar";
import { LeftRail } from "@/components/editor/LeftRail";
import { CanvasLoader } from "@/components/editor/CanvasLoader";
import { PropertiesPanel } from "@/components/editor/PropertiesPanel";
import { CoordinateReadout } from "@/components/editor/CoordinateReadout";
import { TemplateDropzone } from "@/components/editor/TemplateDropzone";
import { CsvPanel } from "@/components/data/CsvPanel";
import { PreviewPanel } from "@/components/preview/PreviewPanel";
import { GenerateDialog } from "@/components/generate/GenerateDialog";

export default function ProjectEditorPage() {
  const params = useParams();
  const projectId = params.id as string;

  const {
    project,
    selectedId,
    saving,
    dirty,
    past,
    future,
    setProject,
    selectElement,
    addElement,
    removeElement,
    duplicateElement,
    reorderElement,
    updateElementLive,
    endEdit,
    undo,
    redo,
    saveElements,
  } = useEditorStore();

  const [loadError, setLoadError] = useState<string | null>(null);
  const [templateUploading, setTemplateUploading] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);

  const [csvOpen, setCsvOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);

  // ---- Load project ----
  useEffect(() => {
    let cancelled = false;
    api
      .getProject(projectId)
      .then((p) => {
        if (!cancelled) setProject(p);
      })
      .catch((e) => {
        if (!cancelled) {
          setLoadError(e instanceof ApiError ? e.message : "Could not load project");
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  // ---- Keyboard shortcuts ----
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !isTyping) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y" && !isTyping) {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && !isTyping) {
        const sel = useEditorStore.getState().selectedId;
        if (sel) {
          e.preventDefault();
          removeElement(sel);
        }
        return;
      }
      if (e.key === "Escape" && !isTyping) {
        selectElement(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo, removeElement, selectElement]);

  // ---- Handlers ----
  const handleUploadTemplate = useCallback(
    async (file: File) => {
      setTemplateUploading(true);
      setTemplateError(null);
      try {
        const updated = await api.uploadTemplate(projectId, file);
        setProject(updated);
      } catch (e) {
        setTemplateError(e instanceof ApiError ? e.message : "Upload failed");
      } finally {
        setTemplateUploading(false);
      }
    },
    [projectId, setProject]
  );

  const handleAddElement = useCallback(
    (type: ElementType) => {
      if (!project?.template) return;
      const defaults = newElementDefaults(type);
      const centerX = project.template.width_px / 2 - defaults.width / 2;
      const centerY = project.template.height_px / 2 - defaults.height / 2;
      const maxZ = project.elements.reduce((m, el) => Math.max(m, el.z_index), 0);
      const element: CanvasElement = {
        id: Math.random().toString(36).slice(2, 14),
        ...defaults,
        x: centerX,
        y: centerY,
        z_index: maxZ + 1,
      };
      addElement(element);
    },
    [project, addElement]
  );

  const handleUploadAsset = useCallback(
    async (file: File) => {
      if (!project || !selectedId) return;
      const el = project.elements.find((e) => e.id === selectedId);
      if (!el) return;
      const res = await api.uploadAsset(project.id, file);
      const aspect = res.height / res.width;
      updateElementLive(selectedId, {
        asset_path: res.asset_path,
        height: Math.round(el.width * aspect),
      });
      endEdit();
    },
    [project, selectedId, updateElementLive, endEdit]
  );

  const handleUploadCsv = useCallback(
    async (file: File): Promise<CsvImportResult> => {
      const result = await api.uploadCsv(projectId, file);
      const updated = await api.getProject(projectId);
      setProject(updated);
      return result;
    },
    [projectId, setProject]
  );

  const handleClearCsv = useCallback(async () => {
    const updated = await api.clearCsv(projectId);
    setProject(updated);
  }, [projectId, setProject]);

  const resolvePlaceholder = useCallback(
    (content: string) => {
      const row = project?.csv_rows?.[0];
      return content.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key) => {
        if (row && key in row) return String(row[key]);
        return `[${key}]`;
      });
    },
    [project]
  );

  const selectedElement = useMemo(
    () => project?.elements.find((el) => el.id === selectedId) ?? null,
    [project, selectedId]
  );

  // ---- Render states ----
  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper-100">
        <div className="text-center">
          <div className="text-danger-600 font-medium mb-2">{loadError}</div>
          <a href="/" className="text-sm text-rule-600 hover:underline">
            ← Back to projects
          </a>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper-100">
        <div className="text-xs font-mono text-graphite-400 uppercase tracking-wider">
          Loading project…
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <EditorTopBar
        projectName={project.name}
        onRename={async (name) => {
          const updated = await api.renameProject(project.id, name);
          setProject(updated);
        }}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={undo}
        onRedo={redo}
        saving={saving}
        dirty={dirty}
        csvRowCount={project.csv_row_count}
        onOpenCsv={() => setCsvOpen(true)}
        onOpenPreview={() => setPreviewOpen(true)}
        onOpenGenerate={() => setGenerateOpen(true)}
        hasTemplate={!!project.template}
      />

      {!project.template ? (
        <TemplateDropzone
          onUpload={handleUploadTemplate}
          uploading={templateUploading}
          error={templateError}
        />
      ) : (
        <>
          <div className="flex-1 flex min-h-0">
            <LeftRail
              elements={project.elements}
              selectedId={selectedId}
              onAdd={handleAddElement}
              onSelect={selectElement}
              onRemove={removeElement}
              onDuplicate={duplicateElement}
              onReorder={reorderElement}
            />

            <CanvasLoader
              template={project.template}
              templateUrl={api.templateImageUrl(project.template.stored_path)}
              assetBaseUrl="/static/templates"
              elements={project.elements}
              selectedId={selectedId}
              onSelect={selectElement}
              onChangeLive={(id, patch) => updateElementLive(id, patch)}
              onChangeCommit={(id, patch) => {
                updateElementLive(id, patch);
                endEdit();
              }}
              resolvePlaceholder={resolvePlaceholder}
            />

            <PropertiesPanel
              element={selectedElement}
              csvColumns={project.csv_columns}
              onChange={(patch) => selectedId && updateElementLive(selectedId, patch)}
              onCommit={(patch) => {
                if (!selectedId) return;
                updateElementLive(selectedId, patch);
                endEdit();
              }}
              onDelete={() => selectedId && removeElement(selectedId)}
              onUploadAsset={handleUploadAsset}
            />
          </div>

          <CoordinateReadout
            element={selectedElement}
            template={project.template}
            elementCount={project.elements.length}
          />
        </>
      )}

      <CsvPanel
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        project={project}
        onUpload={handleUploadCsv}
        onClear={handleClearCsv}
      />
      <PreviewPanel open={previewOpen} onClose={() => setPreviewOpen(false)} project={project} />
      <GenerateDialog open={generateOpen} onClose={() => setGenerateOpen(false)} project={project} />
    </div>
  );
}
