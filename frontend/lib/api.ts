import type {
  Project,
  ProjectSummary,
  CanvasElement,
  CsvImportResult,
  GenerateRequest,
  GenerateJobStatus,
  StarterTemplate,
  BrandAsset,
} from "./types";

const BASE = "/api/projects";

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // response wasn't JSON — keep statusText
    }
    throw new ApiError(res.status, detail);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json();
}

export const api = {
  // ---- Projects ----
  listProjects: (): Promise<ProjectSummary[]> =>
    fetch(BASE).then((r) => handle(r)),

  createProject: (name: string): Promise<Project> =>
    fetch(BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }).then((r) => handle(r)),

  createDemoProject: (): Promise<Project> =>
    fetch(`${BASE}/demo`, { method: "POST" }).then((r) => handle(r)),

  getProject: (id: string): Promise<Project> =>
    fetch(`${BASE}/${id}`).then((r) => handle(r)),

  renameProject: (id: string, name: string): Promise<Project> =>
    fetch(`${BASE}/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }).then((r) => handle(r)),

  deleteProject: (id: string): Promise<void> =>
    fetch(`${BASE}/${id}`, { method: "DELETE" }).then((r) => handle(r)),

  duplicateProject: (id: string): Promise<Project> =>
    fetch(`${BASE}/${id}/duplicate`, { method: "POST" }).then((r) => handle(r)),

  // ---- Elements (design) ----
  saveElements: (id: string, elements: CanvasElement[]): Promise<Project> =>
    fetch(`${BASE}/${id}/elements`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(elements),
    }).then((r) => handle(r)),

  // ---- Templates & Brand Assets ----
  listStarterTemplates: (): Promise<StarterTemplate[]> =>
    fetch("/api/starter-templates").then((r) => handle(r)),

  applyStarterTemplate: (
    id: string,
    templateId: string,
    withDefaults = true
  ): Promise<Project> =>
    fetch(
      `${BASE}/${id}/starter-template/${encodeURIComponent(templateId)}?with_defaults=${withDefaults}`,
      { method: "POST" }
    ).then((r) => handle(r)),

  listBrandAssets: (): Promise<BrandAsset[]> =>
    fetch("/api/brand-assets").then((r) => handle(r)),

  attachBrandAsset: (
    id: string,
    assetId: string
  ): Promise<{ asset_path: string; width: number; height: number }> =>
    fetch(`${BASE}/${id}/brand-asset/${encodeURIComponent(assetId)}`, {
      method: "POST",
    }).then((r) => handle(r)),

  uploadTemplate: (id: string, file: File): Promise<Project> => {
    const form = new FormData();
    form.append("file", file);
    return fetch(`${BASE}/${id}/template`, { method: "POST", body: form }).then(
      (r) => handle(r)
    );
  },

  uploadAsset: (
    id: string,
    file: File
  ): Promise<{ asset_path: string; width: number; height: number }> => {
    const form = new FormData();
    form.append("file", file);
    return fetch(`${BASE}/${id}/assets`, { method: "POST", body: form }).then(
      (r) => handle(r)
    );
  },

  // ---- Excel / CSV Data ----
  uploadCsv: (id: string, file: File, sheetName?: string): Promise<CsvImportResult> => {
    const form = new FormData();
    form.append("file", file);
    const qs = sheetName ? `?sheet_name=${encodeURIComponent(sheetName)}` : "";
    return fetch(`${BASE}/${id}/csv${qs}`, { method: "POST", body: form }).then((r) =>
      handle(r)
    );
  },

  switchExcelSheet: (id: string, sheetName: string): Promise<CsvImportResult> =>
    fetch(`${BASE}/${id}/csv/switch-sheet?sheet_name=${encodeURIComponent(sheetName)}`, {
      method: "POST",
    }).then((r) => handle(r)),

  loadSampleData: (id: string): Promise<CsvImportResult> =>
    fetch(`${BASE}/${id}/sample-data`, { method: "POST" }).then((r) => handle(r)),

  dataTemplateUrl: (id: string, format: "xlsx" | "csv" = "xlsx"): string =>
    `${BASE}/${id}/csv/template?format=${format}`,

  addCsvRow: (id: string, row: Record<string, string>): Promise<Project> =>
    fetch(`${BASE}/${id}/csv/rows`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ row }),
    }).then((r) => handle(r)),

  updateCsvRow: (
    id: string,
    rowIndex: number,
    row: Record<string, string>
  ): Promise<Project> =>
    fetch(`${BASE}/${id}/csv/rows/${rowIndex}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ row }),
    }).then((r) => handle(r)),

  deleteCsvRow: (id: string, rowIndex: number): Promise<Project> =>
    fetch(`${BASE}/${id}/csv/rows/${rowIndex}`, { method: "DELETE" }).then((r) =>
      handle(r)
    ),

  clearCsv: (id: string): Promise<Project> =>
    fetch(`${BASE}/${id}/csv`, { method: "DELETE" }).then((r) => handle(r)),

  // ---- Preview & Single Export ----
  previewUrl: (id: string, rowIndex: number): string =>
    `${BASE}/${id}/preview/${rowIndex}?t=${Date.now()}`,

  previewBlankUrl: (id: string): string =>
    `${BASE}/${id}/preview-blank?t=${Date.now()}`,

  exportSingleUrl: (
    id: string,
    rowIndex: number,
    format: "png" | "pdf",
    filenameField?: string
  ): string => {
    const qs = new URLSearchParams({ format });
    if (filenameField) qs.set("filename_field", filenameField);
    return `${BASE}/${id}/export-single/${rowIndex}?${qs.toString()}`;
  },

  // ---- Generate ----
  generate: (id: string, payload: GenerateRequest): Promise<GenerateJobStatus> =>
    fetch(`${BASE}/${id}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) => handle(r)),

  getJobStatus: (id: string, jobId: string): Promise<GenerateJobStatus> =>
    fetch(`${BASE}/${id}/generate/${jobId}/status`).then((r) => handle(r)),

  downloadUrl: (id: string, jobId: string): string =>
    `${BASE}/${id}/generate/${jobId}/download`,

  // ---- Static asset URLs ----
  templateImageUrl: (storedPath: string): string =>
    `/static/templates/${storedPath}`,
};

export { ApiError };
