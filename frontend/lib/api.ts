import type {
  Project,
  ProjectSummary,
  CanvasElement,
  CsvImportResult,
  GenerateRequest,
  GenerateJobStatus,
} from "./types";

// All requests go through Next.js's rewrite proxy (see next.config.js), so
// relative paths work in both dev and production without CORS headaches —
// the browser only ever talks to the Next.js origin.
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

  // ---- Template ----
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

  // ---- CSV ----
  uploadCsv: (id: string, file: File): Promise<CsvImportResult> => {
    const form = new FormData();
    form.append("file", file);
    return fetch(`${BASE}/${id}/csv`, { method: "POST", body: form }).then((r) =>
      handle(r)
    );
  },

  clearCsv: (id: string): Promise<Project> =>
    fetch(`${BASE}/${id}/csv`, { method: "DELETE" }).then((r) => handle(r)),

  // ---- Preview ----
  previewUrl: (id: string, rowIndex: number): string =>
    `${BASE}/${id}/preview/${rowIndex}?t=${Date.now()}`,

  previewBlankUrl: (id: string): string =>
    `${BASE}/${id}/preview-blank?t=${Date.now()}`,

  // ---- Generate ----
  generate: (id: string, payload: GenerateRequest): Promise<GenerateJobStatus> =>
    fetch(`${BASE}/${id}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) => handle(r)),

  downloadUrl: (id: string, jobId: string): string =>
    `${BASE}/${id}/generate/${jobId}/download`,

  // ---- Static asset URLs (served by backend StaticFiles mount) ----
  templateImageUrl: (storedPath: string): string =>
    `/static/templates/${storedPath}`,
};

export { ApiError };
