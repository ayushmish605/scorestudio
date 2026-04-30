/**
 * Drum key definitions for ScoreStudio.
 *
 * Three layers:
 * 1. Canonical drum key names used in PlaybackEvent.drumKey
 * 2. General MIDI percussion map (MIDI pitch on channel 9)
 * 3. Marching battery map (GM fallback → better samples later)
 *
 * To replace GM samples with a marching library, swap the sampleUrl values
 * in the ToneSamplerEngine config without changing any types or event IDs.
 */

export type DrumKey =
  // ── Concert / drum-set ──────────────────────────────────────────────────
  | "kick"
  | "snare"
  | "snare-ghost"
  | "snare-rimshot"
  | "hi-hat-closed"
  | "hi-hat-open"
  | "hi-hat-pedal"
  | "crash"
  | "crash-2"
  | "ride"
  | "ride-bell"
  | "tom-high"
  | "tom-mid"
  | "tom-low"
  | "tom-floor"
  | "cowbell"
  // ── Marching battery ─────────────────────────────────────────────────────
  | "marching-snare"
  | "marching-snare-flam"
  | "marching-snare-drag"
  | "marching-snare-diddle"
  | "tenor-1"
  | "tenor-2"
  | "tenor-3"
  | "tenor-4"
  | "tenor-spock"
  | "bass-1"
  | "bass-2"
  | "bass-3"
  | "bass-4"
  | "bass-5"
  | "cymbal-crash"
  | "cymbal-suspended"
  // ── Orchestral / concert percussion ──────────────────────────────────────
  | "timpani"
  | "bass-drum-concert"
  | "snare-concert"
  | "tam-tam"
  | "triangle"
  | "tambourine"
  | "castanets";

/**
 * General MIDI percussion map (channel 9, note numbers).
 * Source: https://en.wikipedia.org/wiki/General_MIDI_Level_1#Percussion
 */
export const GM_DRUM_MAP: Record<DrumKey, number> = {
  // Concert / drum-set
  "kick": 36,
  "snare": 38,
  "snare-ghost": 38,
  "snare-rimshot": 40,
  "hi-hat-closed": 42,
  "hi-hat-open": 46,
  "hi-hat-pedal": 44,
  "crash": 49,
  "crash-2": 57,
  "ride": 51,
  "ride-bell": 53,
  "tom-high": 50,
  "tom-mid": 47,
  "tom-low": 45,
  "tom-floor": 43,
  "cowbell": 56,
  // Marching battery → GM fallbacks (replace with real samples later)
  "marching-snare": 38,
  "marching-snare-flam": 40,
  "marching-snare-drag": 38,
  "marching-snare-diddle": 38,
  "tenor-1": 50,
  "tenor-2": 47,
  "tenor-3": 45,
  "tenor-4": 43,
  "tenor-spock": 56,
  "bass-1": 36,
  "bass-2": 35,
  "bass-3": 36,
  "bass-4": 35,
  "bass-5": 36,
  "cymbal-crash": 49,
  "cymbal-suspended": 52,
  // Orchestral
  "timpani": 41,
  "bass-drum-concert": 35,
  "snare-concert": 38,
  "tam-tam": 52,
  "triangle": 81,
  "tambourine": 54,
  "castanets": 85,
};

/** Map a GM MIDI pitch (on ch 9) back to the nearest drum key. */
export function midiPitchToDrumKey(pitch: number): DrumKey {
  for (const [key, value] of Object.entries(GM_DRUM_MAP)) {
    if (value === pitch) return key as DrumKey;
  }
  return "snare";
}

/** MEI staff line number for marching/concert snare families (future use). */
export const MARCHING_SNARE_PITCHES: DrumKey[] = [
  "marching-snare",
  "marching-snare-flam",
  "marching-snare-drag",
  "marching-snare-diddle",
];
