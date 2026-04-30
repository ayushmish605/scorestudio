/**
 * Public API for the playback subsystem.
 *
 * Import from here rather than from individual engine files.
 */

export type { PlaybackEngine } from "./PlaybackEngine";
export type { PlaybackCallbacks } from "./PlaybackEngine";

export type {
  PlaybackTimeline,
  PlaybackEvent,
  PlaybackState,
  ScoreTarget,
  TempoEvent,
  DynamicEvent,
  DynamicMarking,
  MeasureTimeMapEntry,
  NoteTimeMap,
  PartInfo,
  InstrumentInfo,
  InstrumentFamily,
  ArticulationType,
} from "./types";

export { DYNAMIC_VELOCITY } from "./types";

export { buildTimeline, findMeasureAtTime, findAllMeasuresAtTime } from "./timeline/buildTimeline";
export { parseMeiScore } from "./timeline/meiParser";

export { getInstrumentFamily, isPianoFamily, isPercussionFamily, isGuitarFamily } from "./instruments/instrumentFamilies";
export { getGmPatch } from "./instruments/gmPatchMap";
export { GM_DRUM_MAP, midiPitchToDrumKey } from "./instruments/drumKeys";

export { TonePianoEngine, ToneSamplerEngine, SoundFontEngine, AlphaTabPracticeEngine } from "./engines";
