import type { RenderedMeasure } from "@scorestudio/shared";

/**
 * Build a lookup map from measure ID to RenderedMeasure.
 */
export function buildMeasureIndex(
  measures: RenderedMeasure[]
): Map<string, RenderedMeasure> {
  return new Map(measures.map((m) => [m.measureId, m]));
}

/**
 * Return the measure at a given (x, y) coordinate in SVG space.
 */
export function getMeasureAtPoint(
  measures: RenderedMeasure[],
  x: number,
  y: number
): RenderedMeasure | undefined {
  return measures.find((m) => {
    if (!m.bbox) return false;
    const { bbox } = m;
    return (
      x >= bbox.x &&
      x <= bbox.x + bbox.width &&
      y >= bbox.y &&
      y <= bbox.y + bbox.height
    );
  });
}
