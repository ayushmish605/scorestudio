"use client";

/**
 * TonePianoEngine
 *
 * Schedules sampled piano playback using:
 *   - tone@14.6.1  (Transport singleton, Part, Frequency, Draw)
 *   - @tonejs/piano@0.2.x  (multi-velocity Salamander Grand Piano samples)
 *
 * ── tone@14.6.1 API notes ──────────────────────────────────────────────────
 * This version uses the SINGLETON pattern (not the factory-function pattern
 * that was introduced later in tone@14.7+):
 *   - tone.Transport   ← singleton object   (NOT tone.getTransport())
 *   - tone.Draw        ← singleton object   (NOT tone.getDraw())
 *   - tone.start()     ← function that resumes AudioContext
 * All three are exported directly from the module at the top level.
 *
 * ── Dynamic import strategy ───────────────────────────────────────────────
 * Both libraries are imported inside loadTimeline() so they are never
 * evaluated during SSR (AudioContext is unavailable in Node.js).
 * resolveToneExports() normalises the module shape to handle both ESM
 * namespace exports and webpack's CJS-under-.default interop.
 *
 * TODO (Phase 6 – expressive piano):
 *   - Sustain pedal: piano.pedalDown / piano.pedalUp driven by notation events
 *   - Half-pedal / sostenuto simulation
 *   - Left/right hand part separation for coloured highlighting
 *   - Humanisation: ±10 ms timing jitter, ±5 % velocity variance
 *   - Rolled-chord detection (arpeggiate in notation-direction order)
 *   - Staccato shortening (duration → 40 % of written length)
 *   - Tenuto extension (duration → 110 % of written length)
 *   - Rubato via tempo-ramp TempoMap entries
 */

import type { PlaybackEngine } from "../PlaybackEngine";
import type {
  PlaybackTimeline,
  PlaybackState,
  InstrumentFamily,
} from "../types";
import { findMeasureAtTime } from "../timeline/buildTimeline";
import { isPianoFamily } from "../instruments/instrumentFamilies";

// ── tone@14.6.1 shape (singleton API) ────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFn = (...args: any[]) => any;

interface ToneTransport {
  bpm: { value: number };
  start: AnyFn;
  pause: AnyFn;
  stop: AnyFn;
  cancel: AnyFn;
  schedule: (callback: (time: number) => void, time: number | string) => number;
  setLoopPoints: (start: number | string, end: number | string) => void;
  loop: boolean;
  seconds: number;
}

interface ToneDraw {
  schedule: (callback: () => void, time: number) => void;
}

interface ToneHandles {
  start: () => Promise<void>;
  /** tone@14.6.1: direct singleton, NOT a function */
  Transport: ToneTransport;
  /** tone@14.6.1: direct singleton, NOT a function */
  Draw: ToneDraw;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Part: new (callback: (time: number, value: any) => void, data: any[]) => {
    start: (offset: number | string) => void;
    loop: boolean;
    dispose: () => void;
  };
  Frequency: (pitch: number, unit: string) => { toNote: () => string };
}

interface PianoInstance {
  toDestination: () => void;
  load: () => Promise<void>;
  keyDown: (opts: { note: string; time?: number; velocity?: number }) => void;
  keyUp: (opts: { note: string; time?: number }) => void;
  pedalDown: (opts?: { time?: number }) => void;
  pedalUp: (opts?: { time?: number }) => void;
  dispose: () => void;
}

// ── Module-shape normalisation ────────────────────────────────────────────────
// Probes for `Transport` (the singleton) to detect whether exports are on the
// namespace directly (ESM / CJS + __esModule) or wrapped under .default.
function resolveToneExports(raw: unknown): ToneHandles {
  const r = raw as Record<string, unknown>;
  if (r["Transport"] && typeof r["start"] === "function") {
    return r as unknown as ToneHandles;
  }
  const d = r["default"] as Record<string, unknown> | undefined;
  if (d && d["Transport"] && typeof d["start"] === "function") {
    return d as unknown as ToneHandles;
  }
  // Log all keys so failures are trivially diagnosable
  console.warn(
    "[TonePianoEngine] Could not resolve Tone.js exports.",
    "\n  top-level keys:", Object.keys(r).slice(0, 20),
    "\n  .default keys :", d ? Object.keys(d).slice(0, 20) : "none"
  );
  return r as unknown as ToneHandles;
}

function resolvePianoClass(
  raw: unknown
): new (opts: { velocities?: number; release?: boolean; pedal?: boolean }) => PianoInstance {
  const r = raw as Record<string, unknown>;
  if (typeof r["Piano"] === "function") {
    return r["Piano"] as ReturnType<typeof resolvePianoClass>;
  }
  const d = r["default"] as Record<string, unknown> | undefined;
  if (d && typeof d["Piano"] === "function") {
    return d["Piano"] as ReturnType<typeof resolvePianoClass>;
  }
  if (typeof r["default"] === "function") {
    return r["default"] as ReturnType<typeof resolvePianoClass>;
  }
  throw new Error(
    "[TonePianoEngine] Cannot find Piano class in @tonejs/piano. Keys: " +
    Object.keys(r).join(", ")
  );
}

// ── Engine ─────────────────────────────────────────────────────────────────────

export class TonePianoEngine implements PlaybackEngine {
  readonly id = "tone-piano";
  readonly supportedFamilies: InstrumentFamily[] = ["keyboard"];

  onTimeUpdate: ((t: number) => void) | null = null;
  onMeasureChange: ((measureId: string) => void) | null = null;
  onNoteStart: ((noteId: string, measureId: string, partId: string) => void) | null = null;
  onPlaybackStateChange: ((state: PlaybackState) => void) | null = null;

  private _state: PlaybackState = "idle";
  private _currentTime = 0;
  private _timeline: PlaybackTimeline | null = null;
  private _tempoMultiplier = 1;
  private _mutedParts = new Set<string>();
  private _soloedParts = new Set<string>();
  private _lastMeasureId: string | null = null;
  private _pollerId: ReturnType<typeof setTimeout> | null = null;

  private _tone: ToneHandles | null = null;
  private _piano: PianoInstance | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private _part: any = null;

  get state(): PlaybackState { return this._state; }
  get currentTimeSeconds(): number { return this._currentTime; }

  private _setState(s: PlaybackState) {
    this._state = s;
    this.onPlaybackStateChange?.(s);
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  async loadTimeline(timeline: PlaybackTimeline): Promise<void> {
    this._setState("loading");
    this._timeline = timeline;

    try {
      if (!this._tone) {
        this._tone = resolveToneExports(await import("tone"));
      }
      const tone = this._tone;

      if (!this._piano) {
        const PianoClass = resolvePianoClass(await import("@tonejs/piano"));
        this._piano = new PianoClass({ velocities: 5, release: true, pedal: true });
        this._piano.toDestination();
        await this._piano.load();
      }

      // tone@14.6.1: Transport is a singleton
      tone.Transport.bpm.value = (timeline.tempoMap[0]?.bpm ?? 120) * this._tempoMultiplier;

      this._buildPart(timeline);
      this._setState("ready");
    } catch (err) {
      console.error("[TonePianoEngine] loadTimeline failed:", err);
      this._setState("error");
      throw err;
    }
  }

  private _buildPart(timeline: PlaybackTimeline) {
    const tone = this._tone;
    if (!tone || !this._piano) return;

    this._part?.dispose();

    const events = timeline.events.filter(
      (e) => isPianoFamily(e.instrument) && e.midiPitch != null
    );

    if (events.length === 0) { this._part = null; return; }

    const partData = events.map((e) => ({
      time:      e.startTimeSeconds,
      note:      tone.Frequency(e.midiPitch!, "midi").toNote(),
      duration:  e.durationSeconds,
      velocity:  e.velocity / 127,
      noteId:    e.noteId ?? "",
      measureId: e.measureId,
      partId:    e.partId,
    }));

    // Sanity check: warn loudly if every event has the same start time —
    // that's the symptom of "all notes play at once".
    const distinctTimes = new Set(partData.map(p => p.time.toFixed(4)));
    if (distinctTimes.size <= 1 && partData.length > 1) {
      console.error(
        "[TonePianoEngine] ✘ ALL EVENTS HAVE THE SAME START TIME — playback will be wrong.",
        "\n  Sample:", partData.slice(0, 4)
      );
    }
    console.info(
      `[TonePianoEngine] Building Part with ${partData.length} events,`,
      `${distinctTimes.size} distinct onset times,`,
      `time range ${partData[0]?.time.toFixed(2)} → ${partData.at(-1)?.time.toFixed(2)}s`
    );

    const piano = this._piano;
    let firedCount = 0;
    const firstFireTimes: number[] = [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this._part = new tone.Part((audioTime: number, value: any) => {
      if (this._mutedParts.has(value.partId)) return;
      if (this._soloedParts.size > 0 && !this._soloedParts.has(value.partId)) return;

      if (firedCount < 6) {
        firstFireTimes.push(audioTime);
        console.info(
          `[TonePianoEngine] fire#${firedCount} ${value.note}`,
          `audioTime=${audioTime.toFixed(3)}`,
          `scheduled=${value.time.toFixed(3)}`
        );
      }
      firedCount++;

      // audioTime is Web Audio context time — schedule keyDown/keyUp directly.
      // DO NOT use Transport.schedule here: Transport time ≠ audio context time.
      piano.keyDown({ note: value.note, time: audioTime, velocity: value.velocity });
      piano.keyUp({ note: value.note, time: audioTime + value.duration });

      // Draw.schedule fires the callback on the animation frame closest to
      // audioTime, keeping visual highlighting in sync with the audio clock.
      tone.Draw.schedule(() => {
        this.onNoteStart?.(value.noteId, value.measureId, value.partId);
      }, audioTime);

      // TODO (Phase 6): staccato → duration * 0.4; tenuto → duration * 1.1
      // TODO (Phase 6): piano.pedalDown / piano.pedalUp for sustain pedal
      // TODO (Phase 6): humanise timing ±10 ms, velocity ±5 %
    }, partData);

    this._part.start(0);
    this._part.loop = false;
  }

  // ── Transport ─────────────────────────────────────────────────────────────

  async play(): Promise<void> {
    if (!this._tone || !this._timeline) return;
    await this._tone.start(); // resumes the AudioContext after user gesture

    if (this._state === "paused") {
      // Resume from where we left off — no need to rebuild
      this._tone.Transport.start();
    } else {
      // Fresh play from current position (ready / stopped / idle):
      // Cancel any lingering scheduled events and rebuild the Part so the
      // Transport scheduler has a clean set of events to fire.
      this._tone.Transport.cancel(0);
      this._tone.Transport.stop();
      this._tone.Transport.seconds = this._currentTime;
      this._buildPart(this._timeline);
      this._tone.Transport.start();
    }

    this._setState("playing");
    this._startPoller();
  }

  pause(): void {
    this._tone?.Transport.pause();
    this._setState("paused");
    this._stopPoller();
  }

  stop(): void {
    if (!this._tone) return;
    this._tone.Transport.stop();
    this._tone.Transport.cancel(0); // clear all scheduled Part events
    this._setState("stopped");
    this._currentTime = 0;
    this._lastMeasureId = null;
    this._stopPoller();
    // TODO (Phase 6): piano.pedalUp() to release any held sustain
  }

  seek(timeSeconds: number): void {
    if (!this._tone || !this._timeline) return;
    const wasPlaying = this._state === "playing";
    // Cancel current events, reposition, rebuild Part from scratch so that
    // notes before the seek point are skipped and notes after will fire.
    this._tone.Transport.pause();
    this._tone.Transport.cancel(0);
    this._tone.Transport.seconds = timeSeconds;
    this._currentTime = timeSeconds;
    this._buildPart(this._timeline);
    if (wasPlaying) {
      this._tone.Transport.start();
      this._startPoller();
    }
  }

  setTempoMultiplier(multiplier: number): void {
    this._tempoMultiplier = multiplier;
    if (this._tone && this._timeline) {
      const base = this._timeline.tempoMap[0]?.bpm ?? 120;
      this._tone.Transport.bpm.value = base * multiplier;
    }
  }

  setLoopRange(startMeasureId: string, endMeasureId: string): void {
    if (!this._tone || !this._timeline) return;
    const s = this._timeline.measureTimeMap.find((m) => m.measureId === startMeasureId);
    const e = this._timeline.measureTimeMap.find((m) => m.measureId === endMeasureId);
    if (s && e) {
      this._tone.Transport.setLoopPoints(s.startTimeSeconds, e.endTimeSeconds);
      this._tone.Transport.loop = true;
    }
  }

  clearLoop(): void {
    if (this._tone) this._tone.Transport.loop = false;
  }

  setTrackMute(partId: string, muted: boolean): void {
    if (muted) { this._mutedParts.add(partId); } else { this._mutedParts.delete(partId); }
    if (this._timeline) this._buildPart(this._timeline);
  }

  setTrackSolo(partId: string, solo: boolean): void {
    if (solo) { this._soloedParts.add(partId); } else { this._soloedParts.delete(partId); }
    if (this._timeline) this._buildPart(this._timeline);
  }

  dispose(): void {
    this._stopPoller();
    this._part?.dispose();
    this._part = null;
    if (this._tone) {
      this._tone.Transport.stop();
      this._tone.Transport.cancel();
    }
    // Piano samples are retained across score loads — call disposeFull() to fully release.
    this._setState("idle");
  }

  disposeFull(): void {
    this.dispose();
    this._piano?.dispose();
    this._piano = null;
    this._tone = null;
  }

  // ── Polling ───────────────────────────────────────────────────────────────

  private _startPoller(): void {
    this._stopPoller();
    const poll = () => {
      if (this._state !== "playing") return;
      const t = this._tone?.Transport.seconds ?? 0;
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
