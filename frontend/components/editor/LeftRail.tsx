"use client";

import { Type, Image as ImageIcon, PenTool, Award, Trash2, ChevronUp, ChevronDown, Copy } from "lucide-react";
import clsx from "clsx";
import type { CanvasElement, ElementType } from "@/lib/types";
import { IconButton } from "@/components/ui/Button";
import { Divider } from "@/components/ui/Field";

const ELEMENT_TYPES: { type: ElementType; label: string; icon: typeof Type }[] = [
  { type: "text", label: "Text field", icon: Type },
  { type: "image", label: "Image", icon: ImageIcon },
  { type: "signature", label: "Signature", icon: PenTool },
  { type: "logo", label: "Logo", icon: Award },
];

function labelFor(el: CanvasElement): string {
  if (el.type === "text") {
    const trimmed = el.content.trim();
    return trimmed || "Empty text";
  }
  return el.type[0].toUpperCase() + el.type.slice(1);
}

export function LeftRail({
  elements,
  selectedId,
  onAdd,
  onSelect,
  onRemove,
  onDuplicate,
  onReorder,
}: {
  elements: CanvasElement[];
  selectedId: string | null;
  onAdd: (type: ElementType) => void;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
  onReorder: (id: string, dir: "up" | "down") => void;
}) {
  const sorted = [...elements].sort((a, b) => b.z_index - a.z_index);

  return (
    <div className="w-60 shrink-0 flex flex-col h-full bg-paper-50 border-r border-void-900/10">
      <div className="p-3">
        <div className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-2 px-1">
          Add element
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {ELEMENT_TYPES.map(({ type, label, icon: Icon }) => (
            <button
              key={type}
              onClick={() => onAdd(type)}
              className="flex flex-col items-center gap-1.5 py-3 rounded-md border border-void-900/10 hover:border-rule-500/50 hover:bg-rule-50 text-graphite-500 hover:text-rule-600 transition-colors"
              title={`Add ${label}`}
            >
              <Icon size={17} />
              <span className="text-[10px] font-medium leading-none">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <Divider />

      <div className="flex-1 overflow-y-auto thin-scroll p-3">
        <div className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-2 px-1 flex items-center justify-between">
          <span>Layers</span>
          <span>{elements.length}</span>
        </div>

        {sorted.length === 0 ? (
          <div className="text-xs text-graphite-400 px-1 py-4 text-center border border-dashed border-void-900/10 rounded-md">
            No elements yet — add a text field to get started
          </div>
        ) : (
          <ul className="space-y-1">
            {sorted.map((el) => (
              <li
                key={el.id}
                onClick={() => onSelect(el.id)}
                className={clsx(
                  "group flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer border text-sm",
                  el.id === selectedId
                    ? "bg-rule-50 border-rule-500/40 text-rule-700"
                    : "border-transparent hover:bg-void-900/[0.03] text-graphite-600"
                )}
              >
                <ElementTypeIcon type={el.type} />
                <span className="flex-1 truncate font-mono text-xs">{labelFor(el)}</span>
                <div className="hidden group-hover:flex items-center gap-0.5">
                  <IconButton
                    className="w-6 h-6"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorder(el.id, "up");
                    }}
                    title="Bring forward"
                  >
                    <ChevronUp size={13} />
                  </IconButton>
                  <IconButton
                    className="w-6 h-6"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorder(el.id, "down");
                    }}
                    title="Send backward"
                  >
                    <ChevronDown size={13} />
                  </IconButton>
                  <IconButton
                    className="w-6 h-6"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicate(el.id);
                    }}
                    title="Duplicate"
                  >
                    <Copy size={12} />
                  </IconButton>
                  <IconButton
                    className="w-6 h-6 hover:!bg-danger-100 hover:!text-danger-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(el.id);
                    }}
                    title="Delete"
                  >
                    <Trash2 size={12} />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ElementTypeIcon({ type }: { type: ElementType }) {
  const Icon =
    type === "text" ? Type : type === "image" ? ImageIcon : type === "signature" ? PenTool : Award;
  return <Icon size={13} className="shrink-0 opacity-60" />;
}
