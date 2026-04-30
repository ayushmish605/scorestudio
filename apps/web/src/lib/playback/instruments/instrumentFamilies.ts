import type { InstrumentFamily } from "../types";

/**
 * Maps every canonical instrument name ScoreStudio recognises to its family.
 *
 * These names should match the instrument strings in MEI <instrDef> elements,
 * MusicXML <instrument-name>, or the Part.instrument field on PartInfo.
 * Names are lowercase and hyphenated.
 *
 * Add new instruments here as the score library grows.
 */

const FAMILY_MAP: Record<string, InstrumentFamily> = {
  // ── Keyboard ────────────────────────────────────────────────────────────
  "piano": "keyboard",
  "grand-piano": "keyboard",
  "upright-piano": "keyboard",
  "electric-piano": "keyboard",
  "harpsichord": "keyboard",
  "organ": "keyboard",
  "pipe-organ": "keyboard",
  "celesta": "keyboard",
  "clavinet": "keyboard",
  "accordion": "keyboard",

  // ── Guitar family ────────────────────────────────────────────────────────
  "guitar": "guitar",
  "acoustic-guitar": "guitar",
  "electric-guitar": "guitar",
  "classical-guitar": "guitar",
  "nylon-guitar": "guitar",
  "steel-guitar": "guitar",
  "ukulele": "guitar",
  "banjo": "guitar",
  "mandolin": "guitar",

  // ── Bass ────────────────────────────────────────────────────────────────
  "bass": "bass",
  "bass-guitar": "bass",
  "electric-bass": "bass",
  "acoustic-bass": "bass",
  "upright-bass": "bass",
  "fretless-bass": "bass",

  // ── Strings ─────────────────────────────────────────────────────────────
  "violin": "strings",
  "viola": "strings",
  "cello": "strings",
  "double-bass": "strings",
  "string-orchestra": "strings",
  "harp": "strings",

  // ── Woodwinds ────────────────────────────────────────────────────────────
  "flute": "woodwinds",
  "piccolo": "woodwinds",
  "oboe": "woodwinds",
  "cor-anglais": "woodwinds",
  "english-horn": "woodwinds",
  "clarinet": "woodwinds",
  "bass-clarinet": "woodwinds",
  "eb-clarinet": "woodwinds",
  "soprano-saxophone": "woodwinds",
  "alto-saxophone": "woodwinds",
  "tenor-saxophone": "woodwinds",
  "baritone-saxophone": "woodwinds",
  "bassoon": "woodwinds",
  "contrabassoon": "woodwinds",
  "recorder": "woodwinds",

  // ── Brass ────────────────────────────────────────────────────────────────
  "trumpet": "brass",
  "flugelhorn": "brass",
  "piccolo-trumpet": "brass",
  "cornet": "brass",
  "mellophone": "brass",
  "french-horn": "brass",
  "horn": "brass",
  "trombone": "brass",
  "bass-trombone": "brass",
  "euphonium": "brass",
  "baritone-horn": "brass",
  "baritone": "brass",
  "tuba": "brass",
  "sousaphone": "brass",
  "contrabass-tuba": "brass",

  // ── Percussion ────────────────────────────────────────────────────────────
  "drums": "percussion",
  "drum-set": "percussion",
  "snare-drum": "percussion",
  "bass-drum": "percussion",
  "tenor-drum": "percussion",
  "tenor": "percussion",
  "quad": "percussion",
  "quads": "percussion",
  "cymbal": "percussion",
  "crash-cymbal": "percussion",
  "hi-hat": "percussion",
  "ride-cymbal": "percussion",
  "timpani": "percussion",
  "marimba": "percussion",
  "xylophone": "percussion",
  "vibraphone": "percussion",
  "glockenspiel": "percussion",
  "concert-bass-drum": "percussion",
  "concert-snare": "percussion",

  // ── Vocals ──────────────────────────────────────────────────────────────
  "soprano": "vocals",
  "mezzo-soprano": "vocals",
  "alto": "vocals",
  "contralto": "vocals",
  "tenor-voice": "vocals",
  "baritone-voice": "vocals",
  "bass-voice": "vocals",
  "choir": "vocals",
  "voice": "vocals",
};

export function getInstrumentFamily(instrument: string): InstrumentFamily {
  const key = instrument.toLowerCase().replace(/\s+/g, "-");
  return FAMILY_MAP[key] ?? "unknown";
}

export function isPianoFamily(instrument: string): boolean {
  return getInstrumentFamily(instrument) === "keyboard";
}

export function isPercussionFamily(instrument: string): boolean {
  return getInstrumentFamily(instrument) === "percussion";
}

export function isGuitarFamily(instrument: string): boolean {
  const f = getInstrumentFamily(instrument);
  return f === "guitar" || f === "bass";
}
