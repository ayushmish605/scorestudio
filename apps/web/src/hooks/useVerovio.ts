"use client";

import { useState, useCallback, useRef } from "react";
import type { ScoreDocument, RenderedMeasure } from "@/types/score";
import { VerovioRenderer } from "@/lib/verovio/VerovioRenderer";

export type UseVerovioState = {
  status: "idle" | "loading" | "success" | "error";
  svgPages: string[];
  measures: RenderedMeasure[];
  error: string | null;
};

export type UseVerovioReturn = UseVerovioState & {
  renderScore: (score: ScoreDocument) => Promise<void>;
  registerSvgElement: (svgEl: SVGSVGElement, page: number) => void;
  rendererRef: React.RefObject<VerovioRenderer | null>;
};

/**
 * Hook that manages the Verovio rendering lifecycle.
 *
 * Call `renderScore` with a ScoreDocument to trigger rendering.
 * After the SVG is mounted, call `registerSvgElement` to extract measure metadata.
 */
export function useVerovio(): UseVerovioReturn {
  const rendererRef = useRef<VerovioRenderer | null>(null);

  const [state, setState] = useState<UseVerovioState>({
    status: "idle",
    svgPages: [],
    measures: [],
    error: null,
  });

  const renderScore = useCallback(async (score: ScoreDocument) => {
    setState({ status: "loading", svgPages: [], measures: [], error: null });

    try {
      if (!rendererRef.current) {
        rendererRef.current = new VerovioRenderer();
      }

      await rendererRef.current.render(score);
      const svgPages = rendererRef.current.getSvgPages();

      setState({
        status: "success",
        svgPages,
        measures: [],
        error: null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Rendering failed";
      setState({ status: "error", svgPages: [], measures: [], error: message });
    }
  }, []);

  const registerSvgElement = useCallback(
    (svgEl: SVGSVGElement, page: number) => {
      if (!rendererRef.current) return;
      const extracted = rendererRef.current.extractMeasuresFromDOM(svgEl, page);
      setState((prev) => ({
        ...prev,
        measures: [...prev.measures, ...extracted],
      }));
    },
    []
  );

  return { ...state, renderScore, registerSvgElement, rendererRef };
}
