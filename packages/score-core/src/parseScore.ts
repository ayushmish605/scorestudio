import type { ScoreDocument, ScoreSourceType } from "@scorestudio/shared";

/**
 * Detect the source type of a score from its content string.
 */
export function detectSourceType(content: string): ScoreSourceType {
  const trimmed = content.trimStart();

  if (trimmed.includes('<mei ') || trimmed.includes('xmlns="http://www.music-encoding.org')) {
    return "mei";
  }
  if (
    trimmed.includes('<score-partwise') ||
    trimmed.includes('<score-timewise') ||
    trimmed.includes('<!DOCTYPE score-partwise')
  ) {
    return "musicxml";
  }
  if (trimmed.startsWith("X:") || trimmed.startsWith("T:")) {
    return "abc";
  }

  return "unknown";
}

/**
 * Construct a ScoreDocument from raw file content.
 */
export function parseScoreFile(
  id: string,
  title: string,
  content: string,
  composer?: string
): ScoreDocument {
  const sourceType = detectSourceType(content);
  return { id, title, composer, sourceType, content };
}
