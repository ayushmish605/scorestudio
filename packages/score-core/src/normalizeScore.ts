import type { ScoreDocument } from "@scorestudio/shared";

/**
 * Normalize a score document for rendering.
 * Currently a pass-through — will add format conversion utilities here
 * (e.g., ABC → MEI, MusicXML normalization) in future phases.
 */
export function normalizeScore(score: ScoreDocument): ScoreDocument {
  return score;
}
