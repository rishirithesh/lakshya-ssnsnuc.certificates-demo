"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { createPortal } from "react-dom";
import clsx from "clsx";

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  width = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  width?: "sm" | "md" | "lg" | "xl";
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widthClass = {
    sm: "max-w-sm",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
  }[width];

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-void-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        className={clsx(
          "relative w-full bg-paper-50 rounded-xl shadow-canvas max-h-[85vh] flex flex-col",
          widthClass
        )}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-void-900/10 shrink-0">
          <div>
            <h2 className="font-display font-semibold text-void-900 text-lg leading-tight">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-graphite-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-md flex items-center justify-center text-graphite-400 hover:bg-void-900/5 hover:text-void-900 transition-colors shrink-0"
          >
            <X size={16} />
          </button>
        </div>
        <div className="overflow-y-auto thin-scroll flex-1">{children}</div>
      </div>
    </div>,
    document.body
  );
}
