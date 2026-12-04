export type ElementType = "text" | "image" | "signature" | "logo";
export type TextAlign = "left" | "center" | "right";
export type FontWeight = "normal" | "bold";
export type FontStyle = "normal" | "italic";

export interface CanvasElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;

  content: string;
  font_family: string;
  font_size: number;
  font_weight: FontWeight;
  font_style: FontStyle;
  color: string;
  align: TextAlign;
  line_height: number;
  letter_spacing: number;

  asset_path: string | null;
  opacity: number;
  z_index: number;
}

export interface TemplateInfo {
  filename: string;
  stored_path: string;
  content_type: string;
  width_px: number;
  height_px: number;
}

export interface Project {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  template: TemplateInfo | null;
  elements: CanvasElement[];
  csv_columns: string[];
  csv_row_count: number;
  csv_filename: string | null;
  csv_rows: Record<string, string>[];
}

export interface ProjectSummary {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  has_template: boolean;
  element_count: number;
  csv_row_count: number;
}

export interface CsvImportResult {
  columns: string[];
  row_count: number;
  preview_rows: Record<string, string>[];
  unmapped_placeholders: string[];
  unused_columns: string[];
  sheet_names: string[];
  selected_sheet: string | null;
}

export interface StarterTemplate {
  id: string;
  name: string;
  description: string;
  width_px: number;
  height_px: number;
  thumbnail_url: string;
}

export interface BrandAsset {
  id: string;
  name: string;
  description: string;
  width: number;
  height: number;
  url: string;
}

export type ExportFormat = "pdf" | "png" | "zip_pdf" | "zip_png" | "combined_pdf";

export interface GenerateRequest {
  format: ExportFormat;
  filename_field?: string | null;
  row_indices?: number[] | null;
  background?: boolean;
}

export interface GenerateJobStatus {
  job_id: string;
  status: "queued" | "running" | "completed" | "failed";
  total: number;
  completed: number;
  failed: number;
  download_path: string | null;
  errors: string[];
}

export const FONT_FAMILIES = ["DejaVuSans", "DejaVuSerif"] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];

export const FONT_FAMILY_LABELS: Record<string, string> = {
  DejaVuSans: "Sans (DejaVu Sans)",
  DejaVuSerif: "Serif (DejaVu Serif)",
};

export function newElementDefaults(
  type: ElementType,
  overrides: Partial<CanvasElement> = {}
): Omit<CanvasElement, "id"> {
  const base = {
    type,
    x: 100,
    y: 100,
    width: type === "text" ? 360 : 160,
    height: type === "text" ? 64 : 160,
    rotation: 0,
    content: type === "text" ? "{{name}}" : "",
    font_family: "DejaVuSans",
    font_size: 32,
    font_weight: "normal" as FontWeight,
    font_style: "normal" as FontStyle,
    color: "#1a1a1a",
    align: "center" as TextAlign,
    line_height: 1.2,
    letter_spacing: 0,
    asset_path: null,
    opacity: 1,
    z_index: 0,
  };
  return { ...base, ...overrides };
}
