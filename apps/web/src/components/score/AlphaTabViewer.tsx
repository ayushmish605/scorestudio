"use client";

import { useRef, useEffect, useState } from "react";
import type { ScoreDocument } from "@/types/score";
import { AlphaTabRenderer } from "@/lib/alphatab/AlphaTabRenderer";

type Props = {
  score: ScoreDocument;
  className?: string;
};

type Status = "idle" | "loading" | "success" | "error";

/**
 * Renders a Guitar Pro score using alphaTab.
 *
 * ## To enable:
 * 1. Install:  pnpm --filter web add @coderline/alphatab
 * 2. The renderer will work automatically for .gp/.gpx/.gp4/.gp5 files.
 *
 * @see src/lib/alphatab/AlphaTabRenderer.ts
 */
export default function AlphaTabViewer({ score, className }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<AlphaTabRenderer | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;

    (async () => {
      setStatus("loading");
      setError(null);

      rendererRef.current?.destroy();
      const renderer = new AlphaTabRenderer();
      rendererRef.current = renderer;

      try {
        await renderer.renderToDom(container, score);
        if (!cancelled) setStatus("success");
      } catch (err) {
        if (!cancelled) {
          setStatus("error");
          setError(err instanceof Error ? err.message : "Unknown error");
        }
      }
    })();

    return () => {
      cancelled = true;
      rendererRef.current?.destroy();
    };
  }, [score]);

  return (
    <div className={className}>
      {status === "loading" && (
        <div className="flex items-center gap-3 py-12 justify-center text-sm text-gray-500">
          <div className="w-5 h-5 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
          Loading tab…
        </div>
      )}
      {status === "error" && (
        <div className="py-12 px-6 text-center">
          <p className="text-sm font-medium text-rose-600 mb-1">
            alphaTab renderer error
          </p>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">{error}</p>
          <p className="text-xs text-gray-400 mt-3">
            Run{" "}
            <code className="bg-gray-100 px-1 rounded">
              pnpm --filter web add @coderline/alphatab
            </code>{" "}
            to enable tab rendering.
          </p>
        </div>
      )}
      {/* alphaTab mounts its canvas/SVG directly into this div */}
      <div ref={containerRef} className={status === "error" ? "hidden" : ""} />
    </div>
  );
}
