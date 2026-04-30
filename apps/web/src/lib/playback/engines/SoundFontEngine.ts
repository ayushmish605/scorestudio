"use client";

/**
 * SoundFontEngine — General MIDI playback for woodwinds, brass, strings,
 * vocals, and any non-keyboard / non-drum pitched instrument.
 *
 * CURRENT STATUS: Functional via Tone.PolySynth.
 *   - Each PartInfo gets its own polyphonic synth voiced for its instrument
 *     family (sine for vocals, sawtooth for brass/strings, triangle for
 *     woodwinds, square for "unknown") with a simple ADSR envelope.
 *   - Notes are scheduled through the same Tone.Transport as the piano /
 *     drum engines, using a single Tone.Part keyed by `time`.
 *
 * TODO (Phase 3): replace synths with real sampled GM presets — smplr,
 *   soundfont-player, or a server-side FluidSynth render.  When upgrading,
 *   keep the PlaybackEngine surface unchanged so the swap is transparent.
 * TODO (Phase 6): brass mute patches, woodwind legato attack-velocity
 *   reduction, string pizz/arco/tremolo patch switching.
 */

import type { PlaybackEngine } from "../PlaybackEngine";
import type {
  PlaybackTimeline,
  PlaybackState,
  InstrumentFamily,
} from "../types";
import { findMeasureAtTime } from "../timeline/buildTimeline";
import { getInstrumentFamily } from "../instruments/instrumentFamilies";

const SOUNDFONT_FAMILIES: InstrumentFamily[] = [
  "guitar", "bass", "woodwinds", "brass", "strings", "vocals", "electronic", "unknown",
];

// ── Tone.js typing helpers (we only import what we use, dynamically) ─────
interface ToneHandles {
  start: () => Promise<void>;
  Transport: {
    bpm: { value: number };
    seconds: number;
    start: (when?: number) => unknown;
    stop:  (when?: number) => unknown;
    pause: () => unknown;
    cancel: (after?: number) => unknown;
    setLoopPoints: (s: number, e: number) => unknown;
    loop: boolean;
  };
  Draw: { schedule: (cb: () => void, time: number) => unknown };
  Frequency: (value: number, unit: string) => { toNote: () => string };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Part: new (cb: any, events: unknown[]) => {
    start: (t: number) => unknown;
    dispose: () => unknown;
    loop: boolean;
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  PolySynth: new (synth?: any, opts?: unknown) => {
    toDestination: () => unknown;
    triggerAttackRelease: (note: string, dur: number, time?: number, velocity?: number) => unknown;
    dispose: () => unknown;
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveToneExports(mod: any): ToneHandles {
  const t = mod?.default && mod.default.Transport ? mod.default : mod;
  return t as ToneHandles;
}

const ENV_FOR_FAMILY: Record<string, { oscillator: { type: string }; envelope: { attack: number; decay: number; sustain: number; release: number } }> = {
  brass:     { oscillator: { type: "sawtooth" },  envelope: { attack: 0.04, decay: 0.05, sustain: 0.85, release: 0.25 } },
  strings:   { oscillator: { type: "sawtooth" },  envelope: { attack: 0.06, decay: 0.10, sustain: 0.80, release: 0.50 } },
  woodwinds: { oscillator: { type: "triangle" },  envelope: { attack: 0.03, decay: 0.05, sustain: 0.85, release: 0.20 } },
  vocals:    { oscillator: { type: "sine" },      envelope: { attack: 0.06, decay: 0.06, sustain: 0.90, release: 0.40 } },
  guitar:    { oscillator: { type: "triangle" },  envelope: { attack: 0.005,decay: 0.20, sustain: 0.30, release: 0.40 } },
  bass:      { oscillator: { type: "square" },    envelope: { attack: 0.005,decay: 0.20, sustain: 0.50, release: 0.30 } },
  unknown:   { oscillator: { type: "square" },    envelope: { attack: 0.02, decay: 0.10, sustain: 0.70, release: 0.30 } },
};

export class SoundFontEngine implements PlaybackEngine {
  readonly id = "soundfont-gm";
  readonly supportedFamilies: InstrumentFamily[] = SOUNDFONT_FAMILIES;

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
  private _part: any = null;
  /** PartId → poly-synth handle (one per part for clean mute/solo). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private _synths: Map<string, any> = new Map();

  get state(): PlaybackState { return this._state; }
  get currentTimeSeconds(): number { return this._currentTime; }

  private _setState(s: PlaybackState) {
    this._state = s;
    this.onPlaybackStateChange?.(s);
  }

  // ── loadTimeline ─────────────────────────────────────────────────────────

  async loadTimeline(timeline: PlaybackTimeline): Promise<void> {
    this._setState("loading");
    this._timeline = timeline;

    if (!this._tone) {
      const mod = await import("tone");
      this._tone = resolveToneExports(mod);
    }
    const tone = this._tone;

    // Spin up one PolySynth per part (matched to its instrument family).
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const Tone = tone as any;
    for (const part of timeline.parts) {
      if (this._synths.has(part.id)) continue;
      const fam = getInstrumentFamily(part.instrument);
      if (!SOUNDFONT_FAMILIES.includes(fam)) continue;
      const opts = ENV_FOR_FAMILY[fam] ?? ENV_FOR_FAMILY.unknown;
      // Tone.PolySynth(Tone.Synth, options)
      const synth = new Tone.PolySynth(Tone.Synth, opts);
      synth.toDestination();
      this._synths.set(part.id, synth);
    }

    tone.Transport.bpm.value = (timeline.tempoMap[0]?.bpm ?? 120) * this._tempoMultiplier;
    this._buildPart(timeline);

    this._setState("ready");
  }

  private _buildPart(timeline: PlaybackTimeline): void {
    const tone = this._tone;
    if (!tone) return;
    this._part?.dispose();

    const events = timeline.events.filter(
      (e) => SOUNDFONT_FAMILIES.includes(getInstrumentFamily(e.instrument)) && e.midiPitch != null
    );
    if (events.length === 0) { this._part = null; return; }

    const partData = events.map((e) => ({
      time:      e.startTimeSeconds,
      note:      tone.Frequency(e.midiPitch!, "midi").toNote(),
      duration:  Math.max(0.05, e.durationSeconds),
      velocity:  e.velocity / 127,
      noteId:    e.noteId ?? "",
      measureId: e.measureId,
      partId:    e.partId,
    }));

    const distinct = new Set(partData.map(p => p.time.toFixed(4)));
    console.info(
      `[SoundFontEngine] Part with ${partData.length} events,`,
      `${distinct.size} distinct onsets,`,
      `range ${partData[0]?.time.toFixed(2)} → ${partData.at(-1)?.time.toFixed(2)}s`
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this._part = new tone.Part((audioTime: number, value: any) => {
      if (this._mutedParts.has(value.partId)) return;
      if (this._soloedParts.size > 0 && !this._soloedParts.has(value.partId)) return;

      const synth = this._synths.get(value.partId);
      if (!synth) return;
      synth.triggerAttackRelease(value.note, value.duration, audioTime, value.velocity);

      tone.Draw.schedule(() => {
        this.onNoteStart?.(value.noteId, value.measureId, value.partId);
      }, audioTime);
    }, partData);

    this._part.start(0);
    this._part.loop = false;
  }

  // ── Transport ─────────────────────────────────────────────────────────────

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
    for (const synth of this._synths.values()) synth.dispose();
    this._synths.clear();
    this._setState("idle");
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
