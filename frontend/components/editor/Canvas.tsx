"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Stage, Layer, Image as KonvaImage, Transformer } from "react-konva";
import Konva from "konva";
import useImage from "use-image";
import type { CanvasElement, TemplateInfo } from "@/lib/types";
import { ElementNode } from "./ElementNode";
import { RegCorners } from "@/components/ui/Field";

export interface CanvasProps {
  template: TemplateInfo;
  templateUrl: string;
  assetBaseUrl: string;
  elements: CanvasElement[];
  selectedId: string | null;
  zoomMultiplier?: number;
  onComputedScale?: (effectiveScale: number) => void;
  onSelect: (id: string | null) => void;
  onChangeLive: (id: string, patch: Partial<CanvasElement>) => void;
  onChangeCommit: (id: string, patch: Partial<CanvasElement>) => void;
  resolvePlaceholder: (content: string) => string;
}

const RULER_SIZE = 20;
const PADDING = 32;

export function Canvas({
  template,
  templateUrl,
  assetBaseUrl,
  elements,
  selectedId,
  zoomMultiplier = 1,
  onComputedScale,
  onSelect,
  onChangeLive,
  onChangeCommit,
  resolvePlaceholder,
}: CanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 });
  const [templateImg] = useImage(templateUrl, "anonymous");
  const transformerRef = useRef<Konva.Transformer>(null);
  const nodeMapRef = useRef<Record<string, Konva.Group>>({});
  const stageRef = useRef<Konva.Stage>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const availW = Math.max(100, containerSize.width - RULER_SIZE - PADDING * 2);
  const availH = Math.max(100, containerSize.height - RULER_SIZE - PADDING * 2);
  const fitScale = Math.min(availW / template.width_px, availH / template.height_px, 1.5);
  const scale = Math.max(0.15, fitScale * zoomMultiplier);
  const stageW = template.width_px * scale;
  const stageH = template.height_px * scale;

  useEffect(() => {
    onComputedScale?.(scale);
  }, [scale, onComputedScale]);

  const registerNode = useCallback((id: string) => (node: Konva.Group | null) => {
    if (node) nodeMapRef.current[id] = node;
    else delete nodeMapRef.current[id];
  }, []);

  useEffect(() => {
    const tr = transformerRef.current;
    if (!tr) return;
    if (selectedId && nodeMapRef.current[selectedId]) {
      tr.nodes([nodeMapRef.current[selectedId]]);
      tr.getLayer()?.batchDraw();
    } else {
      tr.nodes([]);
    }
  }, [selectedId, elements.length]);

  const tickStep = 100;
  const hTicks = Math.ceil(template.width_px / tickStep);
  const vTicks = Math.ceil(template.height_px / tickStep);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex items-center justify-center overflow-auto thin-scroll bg-paper-100 bg-grid-paper bg-grid-sm"
    >
      <div
        className="relative shrink-0 my-auto"
        style={{ width: stageW + RULER_SIZE, height: stageH + RULER_SIZE }}
      >
        {/* Corner block */}
        <div
          className="absolute top-0 left-0 bg-paper-50 border-r border-b border-void-900/10"
          style={{ width: RULER_SIZE, height: RULER_SIZE }}
        />
        {/* Top ruler */}
        <div
          className="absolute top-0 bg-paper-50 border-b border-void-900/10 overflow-hidden"
          style={{ left: RULER_SIZE, width: stageW, height: RULER_SIZE }}
        >
          {Array.from({ length: hTicks + 1 }).map((_, i) => (
            <div
              key={i}
              className="absolute top-0 h-full flex items-end"
              style={{ left: i * tickStep * scale }}
            >
              <div className="w-px h-2 bg-void-900/30" />
              {i % 2 === 0 && (
                <span className="absolute bottom-2 left-1 text-[9px] font-mono text-graphite-400">
                  {i * tickStep}
                </span>
              )}
            </div>
          ))}
        </div>
        {/* Left ruler */}
        <div
          className="absolute left-0 bg-paper-50 border-r border-void-900/10 overflow-hidden"
          style={{ top: RULER_SIZE, height: stageH, width: RULER_SIZE }}
        >
          {Array.from({ length: vTicks + 1 }).map((_, i) => (
            <div
              key={i}
              className="absolute left-0 w-full flex justify-end"
              style={{ top: i * tickStep * scale }}
            >
              <div className="h-px w-2 bg-void-900/30" />
            </div>
          ))}
        </div>

        {/* Stage viewport */}
        <div
          className="reg-mark relative shadow-canvas"
          style={{
            position: "absolute",
            left: RULER_SIZE,
            top: RULER_SIZE,
            width: stageW,
            height: stageH,
          }}
        >
          <RegCorners className="text-void-900/40 scale-125" />
          <Stage
            ref={stageRef}
            width={stageW}
            height={stageH}
            scaleX={scale}
            scaleY={scale}
            onMouseDown={(e) => {
              if (e.target === e.target.getStage()) onSelect(null);
            }}
          >
            <Layer>
              {templateImg && (
                <KonvaImage
                  image={templateImg}
                  width={template.width_px}
                  height={template.height_px}
                  listening={false}
                />
              )}
              {[...elements]
                .sort((a, b) => a.z_index - b.z_index)
                .map((el) => (
                  <ElementNode
                    key={el.id}
                    element={el}
                    isSelected={el.id === selectedId}
                    displayContent={resolvePlaceholder(el.content)}
                    onSelect={() => onSelect(el.id)}
                    onChangeLive={(patch) => onChangeLive(el.id, patch)}
                    onChangeCommit={(patch) => onChangeCommit(el.id, patch)}
                    registerNode={registerNode(el.id)}
                    assetBaseUrl={assetBaseUrl}
                  />
                ))}
              <Transformer
                ref={transformerRef}
                rotateAnchorOffset={24}
                anchorSize={9}
                anchorCornerRadius={2}
                anchorStroke="#3557E8"
                anchorFill="#FCFBF8"
                borderStroke="#3557E8"
                borderStrokeWidth={1.5}
                rotationSnaps={[0, 90, 180, 270]}
                boundBoxFunc={(oldBox, newBox) => {
                  if (newBox.width < 16 || newBox.height < 16) return oldBox;
                  return newBox;
                }}
              />
            </Layer>
          </Stage>
        </div>
      </div>
    </div>
  );
}
