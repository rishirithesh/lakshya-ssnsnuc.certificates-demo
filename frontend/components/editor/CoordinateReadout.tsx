"use client";

import { ZoomIn, ZoomOut, Maximize2 } from "lucide-react";
import type { CanvasElement, TemplateInfo } from "@/lib/types";

export function CoordinateReadout({
  element,
  template,
  elementCount,
  zoomMultiplier,
  effectiveScale,
  onZoomIn,
  onZoomOut,
  onZoomReset,
}: {
  element: CanvasElement | null;
  template: TemplateInfo;
  elementCount: number;
  zoomMultiplier: number;
  effectiveScale: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
}) {
  return (
    <div className="h-8 shrink-0 flex items-center justify-between px-3 border-t border-void-900/10 bg-paper-50 text-[10px] font-mono text-graphite-400 select-none">
      <div className="flex items-center gap-4">
        <span>
          canvas {template.width_px} × {template.height_px}
        </span>
        <span>
          {elementCount} element{elementCount !== 1 ? "s" : ""}
        </span>
        {element && (
          <div className="hidden sm:flex items-center gap-3 text-rule-600 pl-2 border-l border-void-900/10">
            <span>x {Math.round(element.x)}</span>
            <span>y {Math.round(element.y)}</span>
            <span>w {Math.round(element.width)}</span>
            <span>h {Math.round(element.height)}</span>
            <span>r {Math.round(element.rotation)}°</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onZoomOut}
          className="p-1 rounded hover:bg-void-900/5 hover:text-void-900 transition-colors"
          title="Zoom out"
        >
          <ZoomOut size={12} />
        </button>
        <button
          type="button"
          onClick={onZoomReset}
          className="px-1.5 py-0.5 rounded hover:bg-void-900/5 hover:text-void-900 transition-colors min-w-[44px] text-center"
          title="Fit to screen"
        >
          {Math.round(effectiveScale * 100)}%
        </button>
        <button
          type="button"
          onClick={onZoomIn}
          className="p-1 rounded hover:bg-void-900/5 hover:text-void-900 transition-colors"
          title="Zoom in"
        >
          <ZoomIn size={12} />
        </button>
        {zoomMultiplier !== 1 && (
          <button
            type="button"
            onClick={onZoomReset}
            className="p-1 rounded hover:bg-void-900/5 hover:text-void-900 transition-colors"
            title="Reset zoom to fit"
          >
            <Maximize2 size={11} />
          </button>
        )}
      </div>
    </div>
  );
}
