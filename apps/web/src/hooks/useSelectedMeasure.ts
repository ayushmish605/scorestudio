"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import {
  getMeasureIdFromClickTarget,
  setMeasureHighlight,
} from "@/lib/verovio/extractMeasures";

export type UseSelectedMeasureReturn = {
  selectedMeasureId: string | null;
  selectMeasure: (measureId: string | null) => void;
  handleSvgClick: (event: React.MouseEvent<HTMLDivElement>) => void;
};

/**
 * Manages which measure is currently selected in the rendered SVG.
 *
 * Visual highlights are applied via the transparent hit-area <rect> elements
 * injected by injectMeasureHitAreas() — one per measure, covering the full
 * staff area including empty space.  No CSS outline classes are used.
 */
export function useSelectedMeasure(
  containerRef: React.RefObject<HTMLDivElement | null>
): UseSelectedMeasureReturn {
  const [selectedMeasureId, setSelectedMeasureId] = useState<string | null>(null);
  const prevSelectedRef = useRef<string | null>(null);
  const hoveredRef      = useRef<string | null>(null);

  // ── Selection highlight (click → blue) ─────────────────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (prevSelectedRef.current && prevSelectedRef.current !== selectedMeasureId) {
      setMeasureHighlight(container, prevSelectedRef.current, "none");
    }
    if (selectedMeasureId) {
      setMeasureHighlight(container, selectedMeasureId, "selected");
    }
    prevSelectedRef.current = selectedMeasureId;
  }, [selectedMeasureId, containerRef]);

  // ── Hover highlight (mouseover → light red) ─────────────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onMouseOver = (e: MouseEvent) => {
      const id = getMeasureIdFromClickTarget(e.target);
      if (!id || id === hoveredRef.current) return;

      // Remove old hover (but not if it's the selected measure)
      if (hoveredRef.current && hoveredRef.current !== selectedMeasureId) {
        setMeasureHighlight(container, hoveredRef.current, "none");
      }
      hoveredRef.current = id;

      // Don't override selected highlight with hover
      if (id !== selectedMeasureId) {
        setMeasureHighlight(container, id, "hover");
      }
    };

    const onMouseOut = (e: MouseEvent) => {
      const id = getMeasureIdFromClickTarget(e.target);
      if (!id || id !== hoveredRef.current) return;
      hoveredRef.current = null;
      if (id !== selectedMeasureId) {
        setMeasureHighlight(container, id, "none");
      }
    };

    container.addEventListener("mouseover", onMouseOver);
    container.addEventListener("mouseout",  onMouseOut);
    return () => {
      container.removeEventListener("mouseover", onMouseOver);
      container.removeEventListener("mouseout",  onMouseOut);
    };
  // selectedMeasureId intentionally excluded — we use a ref snapshot below
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef]);

  // Keep selectedMeasureId available inside the event listeners via ref
  const selectedIdRef = useRef(selectedMeasureId);
  useEffect(() => { selectedIdRef.current = selectedMeasureId; }, [selectedMeasureId]);

  const selectMeasure = useCallback((measureId: string | null) => {
    setSelectedMeasureId(measureId);
  }, []);

  const handleSvgClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const measureId = getMeasureIdFromClickTarget(event.target);
      if (measureId) {
        setSelectedMeasureId((prev) => (prev === measureId ? null : measureId));
      }
    },
    []
  );

  return { selectedMeasureId, selectMeasure, handleSvgClick };
}
