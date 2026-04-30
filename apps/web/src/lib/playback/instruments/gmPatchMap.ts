/**
 * General MIDI program numbers (0-based) for canonical instrument names.
 * Reference: https://en.wikipedia.org/wiki/General_MIDI
 */
export const GM_PATCH: Record<string, number> = {
  // ── Piano (0–7) ─────────────────────────────────────────────────────────
  "piano": 0,
  "grand-piano": 0,
  "upright-piano": 1,
  "electric-piano": 4,
  "harpsichord": 6,
  "clavinet": 7,

  // ── Chromatic Perc (8–15) ────────────────────────────────────────────────
  "celesta": 8,
  "glockenspiel": 9,
  "vibraphone": 11,
  "marimba": 12,
  "xylophone": 13,

  // ── Organ (16–23) ───────────────────────────────────────────────────────
  "organ": 19,
  "pipe-organ": 19,
  "accordion": 21,

  // ── Guitar (24–31) ──────────────────────────────────────────────────────
  "classical-guitar": 24,
  "nylon-guitar": 24,
  "acoustic-guitar": 25,
  "steel-guitar": 25,
  "electric-guitar": 27,
  "guitar": 25,
  "ukulele": 24,
  "banjo": 105,
  "mandolin": 25,

  // ── Bass (32–39) ────────────────────────────────────────────────────────
  "bass-guitar": 33,
  "electric-bass": 33,
  "bass": 33,
  "fretless-bass": 35,
  "acoustic-bass": 32,
  "upright-bass": 32,

  // ── Strings (40–47) ─────────────────────────────────────────────────────
  "violin": 40,
  "viola": 41,
  "cello": 42,
  "double-bass": 43,
  "string-orchestra": 48,
  "harp": 46,

  // ── Woodwinds (72–79) ────────────────────────────────────────────────────
  "piccolo": 72,
  "flute": 73,
  "recorder": 74,
  "oboe": 68,
  "english-horn": 69,
  "cor-anglais": 69,
  "bassoon": 70,
  "clarinet": 71,
  "eb-clarinet": 71,
  "bass-clarinet": 71,
  "soprano-saxophone": 64,
  "alto-saxophone": 65,
  "tenor-saxophone": 66,
  "baritone-saxophone": 67,
  "contrabassoon": 70,

  // ── Brass (56–63) ────────────────────────────────────────────────────────
  "trumpet": 56,
  "piccolo-trumpet": 56,
  "cornet": 56,
  "flugelhorn": 56,
  "mellophone": 60,
  "french-horn": 60,
  "horn": 60,
  "trombone": 57,
  "bass-trombone": 57,
  "euphonium": 58,
  "baritone": 58,
  "baritone-horn": 58,
  "tuba": 58,
  "sousaphone": 58,
  "contrabass-tuba": 58,

  // ── Percussion ───────────────────────────────────────────────────────────
  "timpani": 47,

  // ── Voices (52–55) ──────────────────────────────────────────────────────
  "soprano": 52,
  "choir": 52,
  "voice": 52,
};

export function getGmPatch(instrument: string): number {
  const key = instrument.toLowerCase().replace(/\s+/g, "-");
  return GM_PATCH[key] ?? 0;
}
