"use client";

import { useRef, useEffect, useState } from "react";
import {
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Upload,
  Trash2,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  Sparkles,
} from "lucide-react";
import type { BrandAsset, CanvasElement } from "@/lib/types";
import { api } from "@/lib/api";
import { NumberField } from "@/components/ui/NumberField";
import { Select, ColorField, Divider } from "@/components/ui/Field";
import { IconButton, Button } from "@/components/ui/Button";
import { PlaceholderPicker } from "./PlaceholderPicker";

interface PropertiesPanelProps {
  element: CanvasElement | null;
  csvColumns: string[];
  templateWidth: number;
  templateHeight: number;
  onChange: (patch: Partial<CanvasElement>) => void;
  onCommit: (patch: Partial<CanvasElement>) => void;
  onDelete: () => void;
  onUploadAsset: (file: File) => Promise<void>;
  onAttachBrandAsset: (assetId: string) => Promise<void>;
}

export function PropertiesPanel({
  element,
  csvColumns,
  templateWidth,
  templateHeight,
  onChange,
  onCommit,
  onDelete,
  onUploadAsset,
  onAttachBrandAsset,
}: PropertiesPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [brandAssets, setBrandAssets] = useState<BrandAsset[]>([]);
  const [attachingId, setAttachingId] = useState<string | null>(null);

  useEffect(() => {
    api
      .listBrandAssets()
      .then(setBrandAssets)
      .catch(() => {});
  }, []);

  if (!element) {
    return (
      <div className="w-72 shrink-0 border-l border-void-900/10 bg-paper-50 p-5 flex flex-col items-center justify-center text-center">
        <div className="text-xs font-mono text-graphite-400 uppercase tracking-wider mb-1.5">
          No selection
        </div>
        <p className="text-sm text-graphite-400 max-w-[190px]">
          Select an element on the canvas, or a layer on the left, to edit its properties.
        </p>
      </div>
    );
  }

  return (
    <div className="w-72 shrink-0 border-l border-void-900/10 bg-paper-50 overflow-y-auto thin-scroll">
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400">
            {element.type} · {element.id}
          </span>
          <IconButton
            className="hover:!bg-danger-100 hover:!text-danger-600"
            onClick={onDelete}
            title="Delete element"
          >
            <Trash2 size={14} />
          </IconButton>
        </div>

        {element.type === "text" && (
          <>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-1 block">
                Content
              </span>
              <textarea
                value={element.content}
                onChange={(e) => onChange({ content: e.target.value })}
                onBlur={() => onCommit({})}
                rows={3}
                className="w-full px-2.5 py-2 text-sm bg-paper-100 border border-void-900/15 rounded-md outline-none focus:border-rule-500 focus:ring-1 focus:ring-rule-500 resize-none font-mono"
                placeholder="Type text or insert a {{placeholder}}"
              />
              <PlaceholderPicker
                columns={csvColumns}
                onInsert={(token) =>
                  onCommit({ content: `${element.content}${element.content ? " " : ""}${token}` })
                }
              />
            </div>

            <Divider />

            <Select
              label="Font"
              value={element.font_family}
              onChange={(v) => onCommit({ font_family: v })}
              options={[
                { value: "DejaVuSans", label: "Sans (DejaVu Sans)" },
                { value: "DejaVuSerif", label: "Serif (DejaVu Serif)" },
              ]}
            />

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Size"
                value={element.font_size}
                onChange={(v) => onChange({ font_size: v })}
                onCommit={() => onCommit({})}
                min={6}
                max={300}
                suffix="px"
              />
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400">
                  Style
                </span>
                <div className="flex items-center gap-1 h-[34px]">
                  <IconButton
                    active={element.font_weight === "bold"}
                    onClick={() =>
                      onCommit({ font_weight: element.font_weight === "bold" ? "normal" : "bold" })
                    }
                    title="Bold"
                  >
                    <Bold size={14} />
                  </IconButton>
                  <IconButton
                    active={element.font_style === "italic"}
                    onClick={() =>
                      onCommit({ font_style: element.font_style === "italic" ? "normal" : "italic" })
                    }
                    title="Italic"
                  >
                    <Italic size={14} />
                  </IconButton>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400">
                Text Align
              </span>
              <div className="flex items-center gap-1">
                {(["left", "center", "right"] as const).map((a) => {
                  const Icon = a === "left" ? AlignLeft : a === "center" ? AlignCenter : AlignRight;
                  return (
                    <IconButton
                      key={a}
                      active={element.align === a}
                      onClick={() => onCommit({ align: a })}
                      title={`Align ${a}`}
                    >
                      <Icon size={14} />
                    </IconButton>
                  );
                })}
              </div>
            </div>

            <ColorField label="Color" value={element.color} onChange={(v) => onCommit({ color: v })} />

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Line height"
                value={element.line_height}
                onChange={(v) => onChange({ line_height: v })}
                onCommit={() => onCommit({})}
                step={0.1}
                min={0.8}
                max={3}
              />
              <NumberField
                label="Letter spc."
                value={element.letter_spacing}
                onChange={(v) => onChange({ letter_spacing: v })}
                onCommit={() => onCommit({})}
                step={0.5}
                min={-5}
                max={50}
              />
            </div>

            <Divider />
          </>
        )}

        {element.type !== "text" && (
          <>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-1.5 block">
                {element.type === "signature"
                  ? "Signature image"
                  : element.type === "logo"
                  ? "Logo image"
                  : "Image"}
              </span>

              {element.asset_path && (
                <div className="mb-2 p-2 rounded-md border border-void-900/10 bg-paper-100 flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={api.templateImageUrl(element.asset_path)}
                    alt="Selected asset"
                    className="max-h-20 object-contain"
                  />
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) await onUploadAsset(file);
                  e.target.value = "";
                }}
              />
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={13} />
                {element.asset_path ? "Replace image" : "Upload image"}
              </Button>
              <p className="text-[11px] text-graphite-400 mt-1.5 leading-snug">
                Or type a CSV/Excel column like{" "}
                <code className="font-mono text-copper-500">{"{{photo}}"}</code> in Content below for
                per-participant images.
              </p>
            </div>

            {brandAssets.length > 0 && (
              <div>
                <div className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-1.5">
                  <Sparkles size={10} className="text-copper-500" />
                  SSN Lakshya Assets
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {brandAssets.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      disabled={attachingId !== null}
                      onClick={async () => {
                        setAttachingId(asset.id);
                        try {
                          await onAttachBrandAsset(asset.id);
                        } finally {
                          setAttachingId(null);
                        }
                      }}
                      className="flex flex-col items-center gap-1 p-2 rounded-md border border-void-900/10 hover:border-rule-500 transition-colors bg-paper-100 disabled:opacity-50"
                      title={asset.description}
                    >
                      <div
                        className={`w-full h-10 rounded flex items-center justify-center p-1 ${
                          asset.id === "ssn-logo" ? "bg-ssn-500" : "bg-paper-50"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={asset.url}
                          alt={asset.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <span className="text-[10px] font-mono text-graphite-600 truncate w-full text-center">
                        {attachingId === asset.id ? "Adding…" : asset.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-1 block">
                Content (optional placeholder)
              </span>
              <input
                value={element.content}
                onChange={(e) => onChange({ content: e.target.value })}
                onBlur={() => onCommit({})}
                placeholder="{{photo}}"
                className="w-full px-2.5 py-2 text-sm bg-paper-100 border border-void-900/15 rounded-md outline-none focus:border-rule-500 focus:ring-1 focus:ring-rule-500 font-mono"
              />
            </div>

            <Divider />
          </>
        )}

        {/* Align on canvas */}
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-1.5 block">
            Align to canvas
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onCommit({ x: Math.round((templateWidth - element.width) / 2) })}
              title="Center horizontally on certificate"
            >
              <AlignHorizontalJustifyCenter size={13} />
              Center H
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onCommit({ y: Math.round((templateHeight - element.height) / 2) })}
              title="Center vertically on certificate"
            >
              <AlignVerticalJustifyCenter size={13} />
              Center V
            </Button>
          </div>
        </div>

        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-1.5 block">
            Position &amp; size
          </span>
          <div className="grid grid-cols-2 gap-2 mb-2">
            <NumberField
              label="X"
              value={Math.round(element.x)}
              onChange={(v) => onChange({ x: v })}
              onCommit={() => onCommit({})}
              suffix="px"
            />
            <NumberField
              label="Y"
              value={Math.round(element.y)}
              onChange={(v) => onChange({ y: v })}
              onCommit={() => onCommit({})}
              suffix="px"
            />
            <NumberField
              label="Width"
              value={Math.round(element.width)}
              onChange={(v) => onChange({ width: v })}
              onCommit={() => onCommit({})}
              min={16}
              suffix="px"
            />
            <NumberField
              label="Height"
              value={Math.round(element.height)}
              onChange={(v) => onChange({ height: v })}
              onCommit={() => onCommit({})}
              min={16}
              suffix="px"
            />
          </div>
          <NumberField
            label="Rotation"
            value={Math.round(element.rotation)}
            onChange={(v) => onChange({ rotation: v })}
            onCommit={() => onCommit({})}
            suffix="°"
            className="mb-2"
          />
          <NumberField
            label="Opacity"
            value={Math.round(element.opacity * 100)}
            onChange={(v) => onChange({ opacity: Math.max(0, Math.min(100, v)) / 100 })}
            onCommit={() => onCommit({})}
            min={0}
            max={100}
            suffix="%"
          />
        </div>
      </div>
    </div>
  );
}
