import type { ScoreSourceType } from "@/types/score";

/** All file extensions the app can accept. */
export const ACCEPTED_EXTENSIONS = [
  // Verovio-native
  ".mei",
  ".xml",
  ".musicxml",
  ".mxl",   // compressed MusicXML (ZIP)
  ".abc",
  ".pae",   // Plaine & Easie
  // MIDI
  ".mid",
  ".midi",
  // Guitar Pro (alphaTab)
  ".gp",
  ".gpx",
  ".gp3",
  ".gp4",
  ".gp5",
] as const;

/** Accepts string for use in <input accept="..."> */
export const ACCEPTED_EXTENSIONS_ATTR = ACCEPTED_EXTENSIONS.join(",");

export function getExtension(filename: string): string {
  return filename.slice(filename.lastIndexOf(".")).toLowerCase();
}

/**
 * Map file extension → ScoreSourceType.
 * Falls back to sniffing the raw text content for MEI/MusicXML.
 */
export function detectSourceType(
  ext: string,
  contentPeek?: string
): ScoreSourceType {
  switch (ext) {
    case ".mei":
      return "mei";
    case ".xml":
    case ".musicxml":
    case ".mxl":
      return "musicxml";
    case ".abc":
      return "abc";
    case ".pae":
      return "pae";
    case ".mid":
    case ".midi":
      return "midi";
    case ".gp":
    case ".gpx":
    case ".gp3":
    case ".gp4":
    case ".gp5":
      return "gp";
  }

  // Content sniffing for ambiguous / no extension
  if (contentPeek) {
    const t = contentPeek.trimStart();
    if (t.includes("<mei ") || t.includes("music-encoding.org")) return "mei";
    if (
      t.includes("<score-partwise") ||
      t.includes("<score-timewise") ||
      t.includes("<!DOCTYPE score-")
    )
      return "musicxml";
    if (t.startsWith("X:") || t.startsWith("T:") || t.startsWith("%abc"))
      return "abc";
  }

  return "unknown";
}

/** True for formats rendered by alphaTab rather than Verovio. */
export function isAlphaTabFormat(sourceType: ScoreSourceType): boolean {
  return sourceType === "gp";
}

/** Human-readable label for a source type. */
export const SOURCE_TYPE_LABELS: Record<ScoreSourceType, string> = {
  mei: "MEI",
  musicxml: "MusicXML",
  abc: "ABC Notation",
  pae: "Plaine & Easie",
  gp: "Guitar Pro",
  midi: "MIDI",
  unknown: "Unknown",
};
