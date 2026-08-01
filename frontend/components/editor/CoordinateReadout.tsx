"use client";

import type { CanvasElement, TemplateInfo } from "@/lib/types";

export function CoordinateReadout({
  element,
  template,
  elementCount,
}: {
  element: CanvasElement | null;
  template: TemplateInfo;
  elementCount: number;
}) {
  return (
    <div className="h-7 shrink-0 flex items-center justify-between px-3 border-t border-void-900/10 bg-paper-50 text-[10px] font-mono text-graphite-400 select-none">
      <div className="flex items-center gap-4">
        <span>
          canvas {template.width_px} × {template.height_px}
        </span>
        <span>
          {elementCount} element{elementCount !== 1 ? "s" : ""}
        </span>
      </div>
      {element && (
        <div className="flex items-center gap-3 text-rule-600">
          <span>x {Math.round(element.x)}</span>
          <span>y {Math.round(element.y)}</span>
          <span>w {Math.round(element.width)}</span>
          <span>h {Math.round(element.height)}</span>
          <span>r {Math.round(element.rotation)}°</span>
        </div>
      )}
    </div>
  );
}
