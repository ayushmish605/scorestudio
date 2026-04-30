"use client";

/**
 * usePlayback — React hook for the playback subsystem.
 *
 * Manages one active PlaybackEngine and exposes a stable API to the UI.
 * The engine is chosen lazily based on the instruments present in the timeline:
 *   - keyboard instruments → TonePianoEngine
 *   - percussion          → ToneSamplerEngine
 *   - everything else     → SoundFontEngine (stub until Phase 3)
 *   - guitar/bass GP      → AlphaTabPracticeEngine (stub until Phase 5)
 *
 * SVG measure/note highlighting is done via direct DOM class manipulation
 * (same pattern as useSelectedMeasure) to avoid expensive re-renders.
 *
 * Usage:
 *   const pb = usePlayback({ svgContainerRef });
 *   await pb.loadTimeline(timeline);
 *   pb.play();
 */

import { useState, useCallback, useRef, useEffect } from "react";
import type { PlaybackEngine } from "@/lib/playback/PlaybackEngine";
import type {
  PlaybackTimeline,
  PlaybackState,
  PartInfo,
  MeasureTimeMapEntry,
} from "@/lib/playback/types";
import { TonePianoEngine } from "@/lib/playback/engines/TonePianoEngine";
import { ToneSamplerEngine } from "@/lib/playback/engines/ToneSamplerEngine";
import { SoundFontEngine } from "@/lib/playback/engines/SoundFontEngine";
import { getInstrumentFamily } from "@/lib/playback/instruments/instrumentFamilies";
import { setMeasureHighlight } from "@/lib/verovio/extractMeasures";
import { findAllMeasuresAtTime } from "@/lib/playback/timeline/buildTimeline";

// ── Highlight helpers ──────────────────────────────────────────────────────────

const NOTE_ACTIVE_CLASS = "note-active";

function applyNoteHighlight(
  container: HTMLElement | null,
  noteId: string | null,
  prevNoteId: string | null
) {
  if (!container) return;
  if (prevNoteId)
    container.querySelector(`#${CSS.escape(prevNoteId)}`)?.classList.remove(NOTE_ACTIVE_CLASS);
  if (noteId)
    container.querySelector(`#${CSS.escape(noteId)}`)?.classList.add(NOTE_ACTIVE_CLASS);
}

/**
 * Apply / remove the "playback" highlight to a SET of measure IDs.
 * Used to highlight every measure currently playing across all staves.
 */
function applyMultiMeasureHighlight(
  container: HTMLElement | null,
  prevIds: Set<string>,
  nextIds: Set<string>
) {
  if (!container) return;
  for (const id of prevIds)  if (!nextIds.has(id)) setMeasureHighlight(container, id, "none");
  for (const id of nextIds)  if (!prevIds.has(id)) setMeasureHighlight(container, id, "playback");
}

// ── Cursor helpers ────────────────────────────────────────────────────────────

/**
 * Update the playback cursor to span vertically across ALL active measures
 * (Noteflight / MuseScore-style multi-staff bar).
 *
 * Strategy:
 *   - Look up each measureId's <g class="measure"> element.
 *   - Compute the union of their bounding-client-rects.
 *   - Position the cursor at the leftmost edge of that union, with a height
 *     that spans from the topmost staff to the bottommost staff.
 *
 * No React state — direct DOM writes only.
 */
function updateCursorDom(
  container: HTMLElement,
  cursor:    HTMLElement | null,
  measureIds: string[]
): void {
  if (!cursor) return;
  if (measureIds.length === 0) { cursor.style.display = "none"; return; }

  const elements = measureIds
    .map((id) => container.querySelector(`#${CSS.escape(id)}`))
    .filter((el): el is Element => el !== null);

  if (elements.length === 0) { cursor.style.display = "none"; return; }

  // Compute the union of every active measure's bounding rect
  const rects = elements.map((el) => el.getBoundingClientRect());
  const minLeft   = Math.min(...rects.map(r => r.left));
  const minTop    = Math.min(...rects.map(r => r.top));
  const maxBottom = Math.max(...rects.map(r => r.bottom));

  const containerRect = container.getBoundingClientRect();
  const scrollLeft = container.scrollLeft;
  const scrollTop  = container.scrollTop;

  // Small vertical padding so the bar visually overshoots the staff lines a bit
  const PAD_TOP = 6;
  const PAD_BOT = 6;

  cursor.style.display = "block";
  cursor.style.left   = `${minLeft   - containerRect.left  + scrollLeft}px`;
  cursor.style.top    = `${minTop    - containerRect.top   + scrollTop  - PAD_TOP}px`;
  cursor.style.height = `${maxBottom - minTop + PAD_TOP + PAD_BOT}px`;
}

/**
 * Pick all measures playing at the given time, deduplicated by measure number
 * so that we get one entry per staff (top to bottom).  Returns measure IDs.
 */
function activeMeasureIdsAtTime(
  timeline: PlaybackTimeline,
  timeSeconds: number
): { ids: string[]; entries: MeasureTimeMapEntry[] } {
  const entries = findAllMeasuresAtTime(timeline.measureTimeMap, timeSeconds);
  return { ids: entries.map(e => e.measureId), entries };
}

// ── Engine selection ──────────────────────────────────────────────────────────

function pickEngine(timeline: PlaybackTimeline): PlaybackEngine {
  const families = new Set(
    timeline.instruments.map((i) => getInstrumentFamily(i.name))
  );

  // Single-family scores get the most accurate engine.
  // Mixed-family scores (e.g. piano + violin) currently fall back to whichever
  // family has the most parts; a future MultiplexEngine can route per-part.
  // TODO (Phase 4): MultiplexEngine that delegates to one engine per part.
  if (families.size === 1 && families.has("keyboard"))   return new TonePianoEngine();
  if (families.size === 1 && families.has("percussion")) return new ToneSamplerEngine();
  if (families.has("keyboard") && families.size === 2 && families.has("vocals")) {
    return new TonePianoEngine();
  }
  // Strings, brass, woodwinds, vocals, guitar, bass, mixed → SoundFont synth
  return new SoundFontEngine();
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export type UsePlaybackOptions = {
  svgContainerRef: React.RefObject<HTMLElement | null>;
  /** Optional ref to the cursor div — updated via direct DOM writes (no re-renders). */
  cursorRef?: React.RefObject<HTMLDivElement | null>;
};

export type UsePlaybackReturn = {
  state: PlaybackState;
  currentTimeSeconds: number;
  activeMeasureId: string | null;
  activeNoteId: string | null;
  tempoMultiplier: number;
  timeline: PlaybackTimeline | null;
  parts: PartInfo[];
  mutedParts: Set<string>;
  soloedParts: Set<string>;

  loadTimeline: (timeline: PlaybackTimeline) => Promise<void>;
  play: () => Promise<void>;
  pause: () => void;
  stop: () => void;
  seekToTime: (seconds: number) => void;
  seekToMeasure: (measureId: string) => void;
  setTempoMultiplier: (mult: number) => void;
  setLoop: (startMeasureId: string, endMeasureId: string) => void;
  clearLoop: () => void;
  setTrackMute: (partId: string, muted: boolean) => void;
  setTrackSolo: (partId: string, solo: boolean) => void;
};

export function usePlayback({ svgContainerRef, cursorRef }: UsePlaybackOptions): UsePlaybackReturn {
  const engineRef = useRef<PlaybackEngine | null>(null);
  const timelineRef = useRef<PlaybackTimeline | null>(null);

  const [state, setState] = useState<PlaybackState>("idle");
  const [currentTimeSeconds, setCurrentTimeSeconds] = useState(0);
  const [activeMeasureId, setActiveMeasureId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [tempoMultiplier, setTempoMultiplierState] = useState(1);
  const [parts, setParts] = useState<PartInfo[]>([]);
  const [mutedParts, setMutedParts] = useState(new Set<string>());
  const [soloedParts, setSoloedParts] = useState(new Set<string>());

  const activeMeasureRef = useRef<string | null>(null);
  const activeNoteRef = useRef<string | null>(null);
  /** All measure IDs currently playing (one per staff). */
  const activeMeasureSetRef = useRef<Set<string>>(new Set());

  // ── Engine wiring ─────────────────────────────────────────────────────────

  const wireEngine = useCallback((engine: PlaybackEngine) => {
    engine.onPlaybackStateChange = (s) => setState(s);

    engine.onTimeUpdate = (t) => {
      setCurrentTimeSeconds(t);

      // Recompute the full set of active measures (one per staff) from the
      // canonical timeline.  This keeps every staff's measure highlight in
      // sync, even when staves diverge in complex scores.
      const timeline = timelineRef.current;
      if (!timeline) return;
      const { ids } = activeMeasureIdsAtTime(timeline, t);
      const next = new Set(ids);
      const prev = activeMeasureSetRef.current;

      // Apply highlight diff (only mutate DOM where the set changed)
      const container = svgContainerRef.current as HTMLElement | null;
      if (container && (next.size !== prev.size || [...next].some(id => !prev.has(id)))) {
        applyMultiMeasureHighlight(container, prev, next);
        updateCursorDom(container, cursorRef?.current ?? null, ids);
      }
      activeMeasureSetRef.current = next;
    };

    engine.onMeasureChange = (measureId) => {
      activeMeasureRef.current = measureId;
      setActiveMeasureId(measureId);
    };

    engine.onNoteStart = (noteId, _measureId, _partId) => {
      const prev = activeNoteRef.current;
      activeNoteRef.current = noteId;
      setActiveNoteId(noteId);
      applyNoteHighlight(svgContainerRef.current ?? null, noteId, prev);
    };
  }, [svgContainerRef, cursorRef]);

  // ── loadTimeline ─────────────────────────────────────────────────────────

  const loadTimeline = useCallback(async (timeline: PlaybackTimeline) => {
    engineRef.current?.dispose();
    engineRef.current = null;

    const container = svgContainerRef.current as HTMLElement | null;
    if (container) {
      applyMultiMeasureHighlight(container, activeMeasureSetRef.current, new Set());
    }
    applyNoteHighlight(svgContainerRef.current ?? null, null, activeNoteRef.current);
    activeMeasureRef.current = null;
    activeMeasureSetRef.current = new Set();
    activeNoteRef.current = null;
    setActiveMeasureId(null);
    setActiveNoteId(null);
    setCurrentTimeSeconds(0);
    if (cursorRef?.current) cursorRef.current.style.display = "none";

    timelineRef.current = timeline;
    setParts(timeline.parts);

    const engine = pickEngine(timeline);
    wireEngine(engine);
    engineRef.current = engine;

    await engine.loadTimeline(timeline);
  }, [svgContainerRef, cursorRef, wireEngine]);

  // ── Transport ─────────────────────────────────────────────────────────────

  const play = useCallback(async () => {
    await engineRef.current?.play();
  }, []);

  const pause = useCallback(() => {
    engineRef.current?.pause();
  }, []);

  const stop = useCallback(() => {
    const engine = engineRef.current;
    engine?.stop();
    const container = svgContainerRef.current as HTMLElement | null;
    if (container) {
      applyMultiMeasureHighlight(container, activeMeasureSetRef.current, new Set());
    }
    applyNoteHighlight(svgContainerRef.current ?? null, null, activeNoteRef.current);
    activeMeasureRef.current = null;
    activeMeasureSetRef.current = new Set();
    activeNoteRef.current = null;
    setActiveMeasureId(null);
    setActiveNoteId(null);
    setCurrentTimeSeconds(0);
    if (cursorRef?.current) cursorRef.current.style.display = "none";
  }, [svgContainerRef, cursorRef]);

  const seekToTime = useCallback((seconds: number) => {
    engineRef.current?.seek(seconds);
    setCurrentTimeSeconds(seconds);
  }, []);

  const seekToMeasure = useCallback((measureId: string) => {
    const timeline = timelineRef.current;
    if (!timeline) return;
    const entry = timeline.measureTimeMap.find((m) => m.measureId === measureId);
    if (entry != null) {
      engineRef.current?.seek(entry.startTimeSeconds);
      setCurrentTimeSeconds(entry.startTimeSeconds);
    }
  }, []);

  const setTempoMultiplier = useCallback((mult: number) => {
    setTempoMultiplierState(mult);
    engineRef.current?.setTempoMultiplier(mult);
  }, []);

  const setLoop = useCallback((startMeasureId: string, endMeasureId: string) => {
    engineRef.current?.setLoopRange(startMeasureId, endMeasureId);
  }, []);

  const clearLoop = useCallback(() => {
    engineRef.current?.clearLoop();
  }, []);

  const setTrackMute = useCallback((partId: string, muted: boolean) => {
    engineRef.current?.setTrackMute(partId, muted);
    setMutedParts((prev) => {
      const next = new Set(prev);
      if (muted) { next.add(partId); } else { next.delete(partId); }
      return next;
    });
  }, []);

  const setTrackSolo = useCallback((partId: string, solo: boolean) => {
    engineRef.current?.setTrackSolo(partId, solo);
    setSoloedParts((prev) => {
      const next = new Set(prev);
      if (solo) { next.add(partId); } else { next.delete(partId); }
      return next;
    });
  }, []);

  // ── Cleanup on unmount ────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
    };
  }, []);

  return {
    state,
    currentTimeSeconds,
    activeMeasureId,
    activeNoteId,
    tempoMultiplier,
    timeline: timelineRef.current,
    parts,
    mutedParts,
    soloedParts,
    loadTimeline,
    play,
    pause,
    stop,
    seekToTime,
    seekToMeasure,
    setTempoMultiplier,
    setLoop,
    clearLoop,
    setTrackMute,
    setTrackSolo,
  };
}
