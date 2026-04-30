export const ANNOTATION_TYPES = [
  "note",
  "technique",
  "theory",
  "performance",
  "question",
] as const;

export const SCORE_SOURCE_TYPES = [
  "mei",
  "musicxml",
  "abc",
  "gp",
  "unknown",
] as const;

export const DEFAULT_PAGE_WIDTH = 2100;
export const DEFAULT_SCALE = 40;

export const LOCAL_STORAGE_KEY_PREFIX = "scorestudio:annotations:";
