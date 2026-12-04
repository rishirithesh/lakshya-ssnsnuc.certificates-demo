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
import { Modal } from "@/components/ui/Modal";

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
    mergeProjectMetadata,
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

  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewRowIdx, setPreviewRowIdx] = useState(0);
  const [generateOpen, setGenerateOpen] = useState(false);

  const [zoomMultiplier, setZoomMultiplier] = useState(1);
  const [effectiveScale, setEffectiveScale] = useState(1);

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

  // ---- Keyboard shortcuts (undo, redo, duplicate, save, delete, arrow nudge) ----
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveElements(true);
        return;
      }

      if (isTyping) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
        const sel = useEditorStore.getState().selectedId;
        if (sel) {
          e.preventDefault();
          duplicateElement(sel);
        }
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        const sel = useEditorStore.getState().selectedId;
        if (sel) {
          e.preventDefault();
          removeElement(sel);
        }
        return;
      }
      if (e.key === "Escape") {
        selectElement(null);
        return;
      }

      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        const state = useEditorStore.getState();
        const selEl = state.project?.elements.find((el) => el.id === state.selectedId);
        if (!selEl) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        updateElementLive(selEl.id, { x: selEl.x + dx, y: selEl.y + dy });
        endEdit();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo, removeElement, duplicateElement, selectElement, saveElements, updateElementLive, endEdit]);

  // ---- Handlers ----
  const handleUploadTemplate = useCallback(
    async (file: File) => {
      setTemplateUploading(true);
      setTemplateError(null);
      try {
        await saveElements(true);
        const updated = await api.uploadTemplate(projectId, file);
        mergeProjectMetadata(updated);
        setTemplateModalOpen(false);
      } catch (e) {
        setTemplateError(e instanceof ApiError ? e.message : "Upload failed");
      } finally {
        setTemplateUploading(false);
      }
    },
    [projectId, saveElements, mergeProjectMetadata]
  );

  const handlePickStarter = useCallback(
    async (templateId: string) => {
      setTemplateError(null);
      try {
        await saveElements(true);
        const hadElements = (useEditorStore.getState().project?.elements.length ?? 0) > 0;
        const updated = await api.applyStarterTemplate(projectId, templateId, !hadElements);
        if (hadElements) {
          mergeProjectMetadata(updated);
        } else {
          setProject(updated);
        }
        setTemplateModalOpen(false);
      } catch (e) {
        setTemplateError(e instanceof ApiError ? e.message : "Could not load starter template");
      }
    },
    [projectId, saveElements, mergeProjectMetadata, setProject]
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
        x: Math.round(centerX),
        y: Math.round(centerY),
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

  const handleAttachBrandAsset = useCallback(
    async (assetId: string) => {
      if (!project || !selectedId) return;
      const el = project.elements.find((e) => e.id === selectedId);
      if (!el) return;
      const res = await api.attachBrandAsset(project.id, assetId);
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
      await saveElements(true);
      const result = await api.uploadCsv(projectId, file);
      const updated = await api.getProject(projectId);
      mergeProjectMetadata(updated);
      return result;
    },
    [projectId, saveElements, mergeProjectMetadata]
  );

  const handleSwitchSheet = useCallback(
    async (sheetName: string): Promise<CsvImportResult> => {
      await saveElements(true);
      const result = await api.switchExcelSheet(projectId, sheetName);
      const updated = await api.getProject(projectId);
      mergeProjectMetadata(updated);
      return result;
    },
    [projectId, saveElements, mergeProjectMetadata]
  );

  const handleLoadSample = useCallback(async (): Promise<CsvImportResult> => {
    await saveElements(true);
    const result = await api.loadSampleData(projectId);
    const updated = await api.getProject(projectId);
    mergeProjectMetadata(updated);
    return result;
  }, [projectId, saveElements, mergeProjectMetadata]);

  const handleClearCsv = useCallback(async () => {
    await saveElements(true);
    const updated = await api.clearCsv(projectId);
    mergeProjectMetadata(updated);
  }, [projectId, saveElements, mergeProjectMetadata]);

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
          mergeProjectMetadata(updated);
        }}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={undo}
        onRedo={redo}
        saving={saving}
        dirty={dirty}
        onSaveNow={() => saveElements(true)}
        csvRowCount={project.csv_row_count}
        onOpenCsv={() => setCsvOpen(true)}
        onOpenTemplateChange={() => setTemplateModalOpen(true)}
        onOpenPreview={async () => {
          await saveElements(true);
          setPreviewRowIdx(0);
          setPreviewOpen(true);
        }}
        onOpenGenerate={async () => {
          await saveElements(true);
          setGenerateOpen(true);
        }}
        hasTemplate={!!project.template}
      />

      {!project.template ? (
        <TemplateDropzone
          onUpload={handleUploadTemplate}
          onPickStarter={handlePickStarter}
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
              zoomMultiplier={zoomMultiplier}
              onComputedScale={setEffectiveScale}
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
              templateWidth={project.template.width_px}
              templateHeight={project.template.height_px}
              onChange={(patch) => selectedId && updateElementLive(selectedId, patch)}
              onCommit={(patch) => {
                if (!selectedId) return;
                updateElementLive(selectedId, patch);
                endEdit();
              }}
              onDelete={() => selectedId && removeElement(selectedId)}
              onUploadAsset={handleUploadAsset}
              onAttachBrandAsset={handleAttachBrandAsset}
            />
          </div>

          <CoordinateReadout
            element={selectedElement}
            template={project.template}
            elementCount={project.elements.length}
            zoomMultiplier={zoomMultiplier}
            effectiveScale={effectiveScale}
            onZoomIn={() => setZoomMultiplier((z) => Math.min(3, +(z * 1.2).toFixed(2)))}
            onZoomOut={() => setZoomMultiplier((z) => Math.max(0.3, +(z / 1.2).toFixed(2)))}
            onZoomReset={() => setZoomMultiplier(1)}
          />
        </>
      )}

      <Modal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        title="Replace certificate template"
        subtitle="Your placed text & image layers will remain intact"
        width="xl"
      >
        <TemplateDropzone
          onUpload={handleUploadTemplate}
          onPickStarter={handlePickStarter}
          uploading={templateUploading}
          error={templateError}
        />
      </Modal>

      <CsvPanel
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        project={project}
        onUpload={handleUploadCsv}
        onSwitchSheet={handleSwitchSheet}
        onLoadSample={handleLoadSample}
        onClear={handleClearCsv}
        onProjectUpdated={mergeProjectMetadata}
        onPreviewRow={async (idx) => {
          await saveElements(true);
          setCsvOpen(false);
          setPreviewRowIdx(idx);
          setPreviewOpen(true);
        }}
      />

      <PreviewPanel
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        project={project}
        initialRowIndex={previewRowIdx}
      />

      <GenerateDialog
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        project={project}
      />
    </div>
  );
}
