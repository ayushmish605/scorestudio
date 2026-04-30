"use client";

/**
 * AlphaTabPracticeEngine — guitar/bass/ukulele practice mode via alphaTab.
 *
 * CURRENT STATUS: Stub / scaffold.
 *   This engine is only activated when the score type is "gp" (Guitar Pro)
 *   and the user opts into Practice Mode. Standard notation scores continue
 *   to use TonePianoEngine / SoundFontEngine.
 *
 * When alphaTab is installed (`pnpm add @coderline/alphatab`), this engine
 * delegates playback entirely to alphaTab's built-in player. Annotations
 * remain mapped to our canonical scoreId/partId/measureId — alphaTab is
 * treated as a renderer+player, never as the source of truth.
 *
 * IMPLEMENTATION PLAN (Phase 5 – alphaTab practice mode):
 *   1. Import AlphaTab from "@coderline/alphatab" (dynamic import)
 *   2. Create a hidden alphaTab container div
 *   3. Load the GP file via `api.tex` or `api.load(gpBuffer)`
 *   4. Wire alphaTab Player events to our callbacks:
 *      - `api.playerPositionChanged` → onTimeUpdate + onMeasureChange
 *      - `api.beatMouseDown` → onNoteStart (if available)
 *      - `api.playerStateChanged` → onPlaybackStateChange
 *   5. Implement seek via `api.playbackRange` / `api.tickPosition`
 *   6. Implement tempo multiplier via `api.playbackSpeed`
 *   7. Implement mute/solo via `api.changeTrackMute` / `api.changeTrackSolo`
 *
 * TODO (Phase 5): install @coderline/alphatab and implement the above
 * TODO (Phase 6): string bend/vibrato/slide articulations
 * TODO (Phase 6): whammy bar events
 * TODO (Phase 6): palm mute / harmonic sample patches
 */

import type { PlaybackEngine } from "../PlaybackEngine";
import type {
  PlaybackTimeline,
  PlaybackState,
  InstrumentFamily,
} from "../types";
import { findMeasureAtTime } from "../timeline/buildTimeline";

export class AlphaTabPracticeEngine implements PlaybackEngine {
  readonly id = "alphatab-practice";
  readonly supportedFamilies: InstrumentFamily[] = ["guitar", "bass"];

  onTimeUpdate: ((t: number) => void) | null = null;
  onMeasureChange: ((measureId: string) => void) | null = null;
  onNoteStart: ((noteId: string, measureId: string, partId: string) => void) | null = null;
  onPlaybackStateChange: ((state: PlaybackState) => void) | null = null;

  private _state: PlaybackState = "idle";
  private _currentTime = 0;
  private _timeline: PlaybackTimeline | null = null;
  private _tempoMultiplier = 1;
  private _lastMeasureId: string | null = null;
  private _pollerId: ReturnType<typeof setTimeout> | null = null;
  private _startedAt: number | null = null;

  get state(): PlaybackState { return this._state; }
  get currentTimeSeconds(): number { return this._currentTime; }

  private _setState(s: PlaybackState) {
    this._state = s;
    this.onPlaybackStateChange?.(s);
  }

  async loadTimeline(timeline: PlaybackTimeline): Promise<void> {
    this._timeline = timeline;
    console.info(
      "[AlphaTabPracticeEngine] loadTimeline() — alphaTab not installed.\n" +
      "Run: pnpm --filter @scorestudio/web add @coderline/alphatab\n" +
      "Then implement the engine body as described in the file header."
    );
    this._setState("ready");
  }

  async play(): Promise<void> {
    if (!this._timeline) return;
    this._startedAt = Date.now() - this._currentTime * 1000;
    this._setState("playing");
    console.info("[AlphaTabPracticeEngine] play() — stub, no audio");
    this._startPoller();
  }

  pause(): void {
    this._setState("paused");
    this._stopPoller();
  }

  stop(): void {
    this._setState("stopped");
    this._currentTime = 0;
    this._startedAt = null;
    this._lastMeasureId = null;
    this._stopPoller();
  }

  seek(timeSeconds: number): void {
    this._currentTime = timeSeconds;
    if (this._state === "playing" && this._startedAt != null) {
      this._startedAt = Date.now() - timeSeconds * 1000;
    }
    // TODO (Phase 5): api.tickPosition = timeToTick(timeSeconds)
  }

  setTempoMultiplier(multiplier: number): void {
    this._tempoMultiplier = multiplier;
    // TODO (Phase 5): api.playbackSpeed = multiplier
  }

  setLoopRange(startMeasureId: string, endMeasureId: string): void {
    // TODO (Phase 5): api.playbackRange = { startBar, endBar }
    void startMeasureId; void endMeasureId;
  }

  clearLoop(): void {
    // TODO (Phase 5): api.playbackRange = null
  }

  setTrackMute(partId: string, muted: boolean): void {
    // TODO (Phase 5): api.changeTrackMute(track, muted)
    void partId; void muted;
  }

  setTrackSolo(partId: string, solo: boolean): void {
    // TODO (Phase 5): api.changeTrackSolo(track, solo)
    void partId; void solo;
  }

  dispose(): void {
    this._stopPoller();
    // TODO (Phase 5): api.destroy()
    this._setState("idle");
  }

  private _startPoller(): void {
    this._stopPoller();
    const poll = () => {
      if (this._state !== "playing") return;
      const t = this._startedAt != null
        ? (Date.now() - this._startedAt) / 1000 / this._tempoMultiplier
        : this._currentTime;
      this._currentTime = t;
      this.onTimeUpdate?.(t);
      if (this._timeline) {
        const entry = findMeasureAtTime(this._timeline.measureTimeMap, t);
        if (entry && entry.measureId !== this._lastMeasureId) {
          this._lastMeasureId = entry.measureId;
          this.onMeasureChange?.(entry.measureId);
        }
        if (t >= this._timeline.totalDurationSeconds) { this.stop(); return; }
      }
      this._pollerId = setTimeout(poll, 50);
    };
    this._pollerId = setTimeout(poll, 50);
  }

  private _stopPoller(): void {
    if (this._pollerId != null) { clearTimeout(this._pollerId); this._pollerId = null; }
  }
}
