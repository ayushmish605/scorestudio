/**
 * Canonical playback types for ScoreStudio.
 *
 * These types are the single source of truth for timing, events, and score
 * addressing. They must NOT depend on Verovio, alphaTab, MIDI, or any audio
 * library so they can be consumed by any engine.
 */

// ── Score addressing ───────────────────────────────────────────────────────────

/** Stable address into the score that survives renderer changes. */
export type ScoreTarget = {
  scoreId: string;
  partId: string;
  measureId: string;
  noteId?: string;
  /** 1-based measure number */
  measureNumber?: number;
  /** 1-based beat within the measure */
  beatStart: number;
  beatEnd: number;
};

// ── Events ────────────────────────────────────────────────────────────────────

export type ArticulationType =
  | "staccato"
  | "tenuto"
  | "accent"
  | "marcato"
  | "staccatissimo"
  | "portato"
  | "none";

export type DynamicMarking =
  | "ppp" | "pp" | "p" | "mp" | "mf" | "f" | "ff" | "fff";

/**
 * One note/percussion event to schedule at a given time.
 * Engines read these and decide how to produce audio.
 */
export type PlaybackEvent = {
  id: string;
  scoreId: string;
  partId: string;
  measureId: string;
  noteId?: string;

  /** Canonical instrument name, e.g. "piano", "trumpet", "snare-drum". */
  instrument: string;
  /** 0–127. Present for pitched instruments. */
  midiPitch?: number;
  /** For percussion/drum events — see drumKeys.ts for values. */
  drumKey?: string;

  startTimeSeconds: number;
  durationSeconds: number;
  /** 0–127 velocity */
  velocity: number;
  /** MIDI channel 0–15, optional */
  channel?: number;

  articulation?: ArticulationType;
  dynamic?: DynamicMarking;

  // ── TODO (expressive playback Phase 6) ──────────────────────────────────
  // tied?: boolean;             // sustained across a barline
  // slurStart?: boolean;        // start of a slur phrase
  // slurEnd?: boolean;          // end of a slur phrase
  // trillNote?: number;         // MIDI pitch of trill auxiliary note
  // fermata?: boolean;          // fermata — engine should hold
  // ornament?: "trill" | "mordent" | "turn" | "grace";
};

// ── Tempo ────────────────────────────────────────────────────────────────────

export type TempoEvent = {
  bpm: number;
  startTimeSeconds: number;
  /** Optional reference back to the MEI/MusicXML element. */
  measureId?: string;
  /** 1-based beat within the measure at which this tempo applies. */
  beat?: number;
};

// ── Dynamics ─────────────────────────────────────────────────────────────────

export type DynamicEvent = {
  marking: DynamicMarking;
  /** Scalar velocity (0–127) corresponding to this marking. */
  velocity: number;
  targetRange: ScoreTarget;

  // ── TODO (Phase 6) ───────────────────────────────────────────────────────
  // ramp?: {
  //   direction: "crescendo" | "diminuendo";
  //   endVelocity: number;
  //   endTimeSeconds: number;
  // };
};

// ── Time maps ─────────────────────────────────────────────────────────────────

export type MeasureTimeMapEntry = {
  measureId: string;
  /** 1-based */
  measureNumber: number;
  startTimeSeconds: number;
  endTimeSeconds: number;
  /** Taken from the first part (usually the conductor/melody part). */
  partId: string;
};

/** noteId → absolute startTimeSeconds. Enables O(1) seek-to-note. */
export type NoteTimeMap = Record<string, number>;

// ── Parts & instruments ───────────────────────────────────────────────────────

export type PartInfo = {
  id: string;
  name: string;
  abbreviation?: string;
  instrument: string;
  /** MIDI channel assigned to this part (0–15). */
  midiChannel?: number;
  /** Whether the part is currently muted by the user. */
  muted?: boolean;
  /** Whether the part is currently soloed. */
  solo?: boolean;
};

export type InstrumentInfo = {
  /** Canonical name, matches PlaybackEvent.instrument */
  name: string;
  family: InstrumentFamily;
  /** General MIDI program number 0–127 */
  gmPatch?: number;
  /** Whether this is a percussion instrument (uses drum channel 9). */
  isPercussion?: boolean;
};

export type InstrumentFamily =
  | "keyboard"
  | "guitar"
  | "bass"
  | "strings"
  | "woodwinds"
  | "brass"
  | "percussion"
  | "vocals"
  | "electronic"
  | "unknown";

// ── The canonical PlaybackTimeline ────────────────────────────────────────────

/**
 * Complete, renderer-independent representation of when every note plays.
 *
 * Built once after a score is rendered and shared across all engines.
 * Engines should treat this as immutable.
 */
export type PlaybackTimeline = {
  scoreId: string;
  events: PlaybackEvent[];
  tempoMap: TempoEvent[];
  dynamicEvents: DynamicEvent[];
  measureTimeMap: MeasureTimeMapEntry[];
  noteTimeMap: NoteTimeMap;
  totalDurationSeconds: number;
  parts: PartInfo[];
  instruments: InstrumentInfo[];
};

// ── Engine state ─────────────────────────────────────────────────────────────

export type PlaybackState =
  | "idle"      // no timeline loaded
  | "loading"   // loading samples / initialising audio context
  | "ready"     // loaded, stopped at t=0
  | "playing"
  | "paused"
  | "stopped"
  | "error";

// ── Dynamic velocity map ─────────────────────────────────────────────────────

export const DYNAMIC_VELOCITY: Record<DynamicMarking, number> = {
  ppp: 16,
  pp: 33,
  p: 49,
  mp: 64,
  mf: 80,
  f: 96,
  ff: 112,
  fff: 127,
};
