"use client";

import dynamic from "next/dynamic";
import type { CanvasProps } from "./Canvas";

const CanvasImpl = dynamic(() => import("./Canvas").then((m) => m.Canvas), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-paper-100 bg-grid-paper bg-grid-sm">
      <div className="text-xs font-mono text-graphite-400 uppercase tracking-wider">
        Loading canvas…
      </div>
    </div>
  ),
});

export function CanvasLoader(props: CanvasProps) {
  return <CanvasImpl {...props} />;
}
