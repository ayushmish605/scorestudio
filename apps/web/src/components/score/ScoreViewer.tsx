"use client";

import { useEffect, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";

type ScoreViewerProps = {
  svgPages: string[];
  status: "idle" | "loading" | "success" | "error";
  error: string | null;
  onSvgMounted?: (svgEl: SVGSVGElement, page: number) => void;
  onMeasureClick?: (event: React.MouseEvent<HTMLDivElement>) => void;
  className?: string;
};

/**
 * Renders the score SVG output from Verovio.
 * Delegates click handling and measure extraction registration to parent.
 */
export default function ScoreViewer({
  svgPages,
  status,
  error,
  onSvgMounted,
  onMeasureClick,
  className,
}: ScoreViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const registerSvgs = useCallback(() => {
    if (!containerRef.current || !onSvgMounted) return;
    const svgEls =
      containerRef.current.querySelectorAll<SVGSVGElement>("svg");
    svgEls.forEach((svgEl, index) => {
      onSvgMounted(svgEl, index + 1);
    });
  }, [onSvgMounted]);

  useEffect(() => {
    if (status === "success" && svgPages.length > 0) {
      // Small timeout to ensure SVG is painted before getBBox() calls
      const id = requestAnimationFrame(() => {
        registerSvgs();
      });
      return () => cancelAnimationFrame(id);
    }
  }, [status, svgPages, registerSvgs]);

  if (status === "idle") {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center h-full text-center px-8",
          className
        )}
      >
        <div className="w-16 h-16 mb-6 rounded-2xl bg-blue-50 flex items-center justify-center">
          <svg
            className="w-8 h-8 text-blue-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"
            />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-800 mb-2">
          No score loaded
        </h3>
        <p className="text-sm text-gray-500 max-w-xs">
          Click{" "}
          <span className="font-medium text-blue-600">Load Demo Score</span> in
          the toolbar to render a sample score, or upload your own MEI or
          MusicXML file.
        </p>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center h-full gap-4",
          className
        )}
      >
        <div className="w-10 h-10 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
        <p className="text-sm text-gray-500">Rendering score…</p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center h-full gap-3 px-8 text-center",
          className
        )}
      >
        <div className="w-12 h-12 rounded-xl bg-rose-50 flex items-center justify-center">
          <svg
            className="w-6 h-6 text-rose-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <p className="text-sm font-medium text-rose-700">Rendering error</p>
        <p className="text-xs text-gray-500 max-w-xs">{error}</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        "score-svg-container select-none cursor-default",
        className
      )}
      onClick={onMeasureClick}
    >
      {svgPages.map((svg, i) => (
        <div
          key={i}
          className="score-page mb-6 last:mb-0"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ))}
    </div>
  );
}
