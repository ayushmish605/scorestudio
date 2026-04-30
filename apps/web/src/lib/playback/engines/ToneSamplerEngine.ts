"use client";

/**
 * ToneSamplerEngine — drum and pitched-percussion playback via Tone.Sampler.
 *
 * Uses freely available CR78-style GM drum samples from the Tone.js CDN.
 * Each drum key maps to a MIDI note on General MIDI channel 9 (drumKeys.ts).
 *
 * Marching battery samples can be swapped in by replacing DRUM_SAMPLE_URLS
 * with a custom sample pack — no changes to types or event IDs are needed.
 *
 * TODO (Phase 4 – drums):
 *   - Load custom marching battery sample pack
 *   - Support flam / drag / diddle articulations
 *   - Support percussion rolls via rapid rescheduled hits
 *   - Add timpani glissando (pitch-bend simulation)
 */

import type { PlaybackEngine } from "../PlaybackEngine";
import type {
  PlaybackTimeline,
  PlaybackState,
  InstrumentFamily,
} from "../types";
import { findMeasureAtTime } from "../timeline/buildTimeline";
import { isPercussionFamily } from "../instruments/instrumentFamilies";
import { GM_DRUM_MAP } from "../instruments/drumKeys";

// ── Sample URLs ───────────────────────────────────────────────────────────────
const CDN = "https://tonejs.github.io/audio/drum-samples/";

const DRUM_SAMPLE_URLS: Record<string, string> = {
  "C2":  `${CDN}CR78/kick.mp3`,
  "D2":  `${CDN}CR78/snare.mp3`,
  "F#2": `${CDN}CR78/hihat.mp3`,
  "A#2": `${CDN}CR78/hihat.mp3`,
  "C3":  `${CDN}CR78/crash.mp3`,
  "D3":  `${CDN}CR78/crash.mp3`,
};

// ── tone@14.6.1 shape (singleton API) ────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFn = (...args: any[]) => any;
interface ToneTransport {
  bpm: { value: number };
  start: AnyFn; pause: AnyFn; stop: AnyFn;
  cancel: (after?: number) => void;
  setLoopPoints: (a: number | string, b: number | string) => void;
  loop: boolean;
  seconds: number;
}
interface ToneHandles {
  start: () => Promise<void>;
  /** tone@14.6.1: direct singleton, NOT a function */
  Transport: ToneTransport;
  Draw: { schedule: (cb: () => void, time: number) => void };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Sampler: new (urls: Record<string, string>, opts?: any) => any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Part: new (cb: (time: number, value: any) => void, data: any[]) => any;
  Frequency: (pitch: number, unit: string) => { toNote: () => string };
}

function resolveToneExports(raw: unknown): ToneHandles {
  const r = raw as Record<string, unknown>;
  if (r["Transport"] && typeof r["start"] === "function") return r as unknown as ToneHandles;
  const d = r["default"] as Record<string, unknown> | undefined;
  if (d && d["Transport"] && typeof d["start"] === "function") return d as unknown as ToneHandles;
  console.warn("[ToneSamplerEngine] Unexpected Tone.js module shape. Keys:", Object.keys(r));
  return r as unknown as ToneHandles;
}

// ── Engine ────────────────────────────────────────────────────────────────────

export class ToneSamplerEngine implements PlaybackEngine {
  readonly id = "tone-sampler-drums";
  readonly supportedFamilies: InstrumentFamily[] = ["percussion"];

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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private _sampler: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private _part: any = null;

  get state(): PlaybackState { return this._state; }
  get currentTimeSeconds(): number { return this._currentTime; }

  private _setState(s: PlaybackState) { this._state = s; this.onPlaybackStateChange?.(s); }

  async loadTimeline(timeline: PlaybackTimeline): Promise<void> {
    this._setState("loading");
    this._timeline = timeline;

    try {
      if (!this._tone) {
        this._tone = resolveToneExports(await import("tone"));
      }

      const tone = this._tone;

      if (!this._sampler) {
        await new Promise<void>((resolve, reject) => {
          this._sampler = new tone.Sampler(DRUM_SAMPLE_URLS, {
            onload: resolve,
            onerror: reject,
          }).toDestination();
        });
      }

      tone.Transport.bpm.value = (timeline.tempoMap[0]?.bpm ?? 120) * this._tempoMultiplier;
      this._buildPart(timeline);
      this._setState("ready");
    } catch (err) {
      console.error("[ToneSamplerEngine] Failed to load:", err);
      this._setState("error");
      throw err;
    }
  }

  private _buildPart(timeline: PlaybackTimeline) {
    const tone = this._tone;
    if (!tone || !this._sampler) return;

    this._part?.dispose();

    const drumEvents = timeline.events.filter((e) => isPercussionFamily(e.instrument));
    if (drumEvents.length === 0) { this._part = null; return; }

    const partData = drumEvents.map((e) => {
      const pitch = e.midiPitch
        ?? (e.drumKey ? (GM_DRUM_MAP[e.drumKey as keyof typeof GM_DRUM_MAP] ?? 38) : 38);
      return {
        time: e.startTimeSeconds,
        note: tone.Frequency(pitch, "midi").toNote(),
        duration: Math.max(e.durationSeconds, 0.05),
        velocity: e.velocity / 127,
        noteId: e.noteId ?? "",
        measureId: e.measureId,
        partId: e.partId,
      };
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this._part = new tone.Part((audioTime: number, value: any) => {
      if (this._mutedParts.has(value.partId)) return;
      if (this._soloedParts.size > 0 && !this._soloedParts.has(value.partId)) return;

      this._sampler.triggerAttackRelease(value.note, value.duration, audioTime, value.velocity);

      tone.Draw.schedule(() => {
        this.onNoteStart?.(value.noteId, value.measureId, value.partId);
      }, audioTime);

      // TODO (Phase 6): flam = two rapid hits ~30 ms apart
      // TODO (Phase 6): roll = looped triggerAttack at 32nd-note subdivision
      // TODO (Phase 6): marcato → velocity boost; ghost note → softer velocity
    }, partData);

    this._part.start(0);
    this._part.loop = false;
  }

  async play(): Promise<void> {
    if (!this._tone || !this._timeline) return;
    await this._tone.start();

    if (this._state === "paused") {
      this._tone.Transport.start();
    } else {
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
    this._tone.Transport.cancel(0);
    this._setState("stopped");
    this._currentTime = 0;
    this._lastMeasureId = null;
    this._stopPoller();
  }

  seek(timeSeconds: number): void {
    if (!this._tone || !this._timeline) return;
    const wasPlaying = this._state === "playing";
    this._tone.Transport.pause();
    this._tone.Transport.cancel(0);
    this._tone.Transport.seconds = timeSeconds;
    this._currentTime = timeSeconds;
    this._buildPart(this._timeline);
    if (wasPlaying) { this._tone.Transport.start(); this._startPoller(); }
  }

  setTempoMultiplier(multiplier: number): void {
    this._tempoMultiplier = multiplier;
    if (this._tone && this._timeline) {
      this._tone.Transport.bpm.value = (this._timeline.tempoMap[0]?.bpm ?? 120) * multiplier;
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

  clearLoop(): void { if (this._tone) this._tone.Transport.loop = false; }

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
    this._sampler?.dispose();
    this._part = null;
    this._sampler = null;
    this._setState("idle");
  }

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
