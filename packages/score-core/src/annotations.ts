import type { ScoreAnnotation, AnnotationType } from "@scorestudio/shared";

/**
 * Group annotations by measure ID for efficient lookup.
 */
export function groupByMeasure(
  annotations: ScoreAnnotation[]
): Map<string, ScoreAnnotation[]> {
  const map = new Map<string, ScoreAnnotation[]>();
  for (const ann of annotations) {
    const existing = map.get(ann.measureId) ?? [];
    existing.push(ann);
    map.set(ann.measureId, existing);
  }
  return map;
}

/**
 * Filter annotations by type.
 */
export function filterByType(
  annotations: ScoreAnnotation[],
  type: AnnotationType
): ScoreAnnotation[] {
  return annotations.filter((a) => a.type === type);
}

/**
 * Sort annotations by creation date (oldest first).
 */
export function sortByDate(annotations: ScoreAnnotation[]): ScoreAnnotation[] {
  return [...annotations].sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}
