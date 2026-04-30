"use client";

import type { RenderedMeasure } from "@/types/score";

type MeasureOverlayProps = {
  measures: RenderedMeasure[];
  selectedMeasureId: string | null;
  onSelect: (measureId: string) => void;
  svgContainerRef: React.RefObject<HTMLDivElement | null>;
};

/**
 * Renders invisible clickable overlay elements on top of each measure.
 * This is an alternative approach to direct SVG DOM manipulation.
 * Currently unused — click handling is done directly on the SVG via useSelectedMeasure.
 * Kept as a reference implementation for future overlay-based selection.
 */
export default function MeasureOverlay({
  measures,
  selectedMeasureId,
  onSelect,
  svgContainerRef,
}: MeasureOverlayProps) {
  if (!svgContainerRef.current) return null;

  return (
    <>
      {measures
        .filter((m) => m.bbox)
        .map((measure) => (
          <div
            key={measure.measureId}
            role="button"
            tabIndex={0}
            aria-label={`Measure ${measure.measureId}`}
            onClick={() => onSelect(measure.measureId)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                onSelect(measure.measureId);
              }
            }}
            style={{
              position: "absolute",
              left: measure.bbox!.x,
              top: measure.bbox!.y,
              width: measure.bbox!.width,
              height: measure.bbox!.height,
              cursor: "pointer",
              background:
                selectedMeasureId === measure.measureId
                  ? "rgba(37, 99, 235, 0.12)"
                  : "transparent",
              border:
                selectedMeasureId === measure.measureId
                  ? "1px solid rgba(37, 99, 235, 0.5)"
                  : "1px solid transparent",
              borderRadius: 2,
              transition: "background 0.15s ease",
            }}
          />
        ))}
    </>
  );
}
