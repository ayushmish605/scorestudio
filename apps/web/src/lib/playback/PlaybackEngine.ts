/**
 * PlaybackEngine interface.
 *
 * Every audio backend (Tone.js piano, drum sampler, SoundFont GM,
 * alphaTab practice mode, FluidSynth server-side) implements this interface
 * so the UI and the usePlayback hook never depend on a specific library.
 *
 * Callbacks use plain function references (not EventEmitter) for React
 * compatibility — they are safe to set/replace on each render cycle.
 */

import type {
  PlaybackTimeline,
  PlaybackState,
  InstrumentFamily,
} from "./types";

// ── Callbacks the engine fires ────────────────────────────────────────────────

export type PlaybackCallbacks = {
  /**
   * Fires on a ~50 ms polling interval while playing.
   * Use to drive the playback cursor in the UI.
   */
  onTimeUpdate: ((timeSeconds: number) => void) | null;

  /**
   * Fires when playback crosses into a new measure.
   * measureId is the canonical score measure ID.
   */
  onMeasureChange: ((measureId: string) => void) | null;

  /**
   * Fires at the precise scheduled onset of a note.
   * May be called ahead of the audio callback (Web Audio scheduling).
   */
  onNoteStart:
    | ((noteId: string, measureId: string, partId: string) => void)
    | null;

  /** Fires whenever the engine's PlaybackState changes. */
  onPlaybackStateChange: ((state: PlaybackState) => void) | null;
};

// ── Main interface ─────────────────────────────────────────────────────────────

export interface PlaybackEngine extends PlaybackCallbacks {
  /** Unique id for this engine type, e.g. "tone-piano" */
  readonly id: string;

  /**
   * Instrument families this engine can handle.
   * The router uses this to decide which engine receives which events.
   */
  readonly supportedFamilies: InstrumentFamily[];

  // ── Lifecycle ───────────────────────────────────────────────────────────

  /**
   * Initialise the engine with the canonical timeline.
   * May load audio samples; should resolve when playback is ready.
   */
  loadTimeline(timeline: PlaybackTimeline): Promise<void>;

  /** Start or resume playback. */
  play(): Promise<void>;

  /** Pause playback at the current position. */
  pause(): void;

  /** Stop playback and reset to t = 0. */
  stop(): void;

  /**
   * Jump to an arbitrary time position.
   * If currently playing, playback continues from the new position.
   */
  seek(timeSeconds: number): void;

  // ── Transport ───────────────────────────────────────────────────────────

  /**
   * Scale the base BPM.  1.0 = score tempo, 0.5 = half speed, 2.0 = double.
   * Useful for practice mode ("slow down to 70%").
   */
  setTempoMultiplier(multiplier: number): void;

  /**
   * Loop between two measures (inclusive).
   * Does nothing if the engine does not support looping.
   */
  setLoopRange(startMeasureId: string, endMeasureId: string): void;

  /** Remove any active loop. */
  clearLoop(): void;

  // ── Track controls ──────────────────────────────────────────────────────

  /** Silence a part (but keep scheduling it so unmute resumes in sync). */
  setTrackMute(partId: string, muted: boolean): void;

  /**
   * Solo a part — all non-soloed parts are silenced.
   * Calling with solo=false removes the solo from this part.
   */
  setTrackSolo(partId: string, solo: boolean): void;

  // ── Cleanup ─────────────────────────────────────────────────────────────

  /** Release all audio nodes, workers, and scheduled events. */
  dispose(): void;

  // ── Read-only state ─────────────────────────────────────────────────────

  readonly state: PlaybackState;
  readonly currentTimeSeconds: number;
}
