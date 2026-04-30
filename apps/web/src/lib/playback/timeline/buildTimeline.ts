"use client";

/**
 * buildTimeline — converts a rendered score into a canonical PlaybackTimeline.
 *
 * Strategy (verified by scripts/test-timing.mjs):
 *   1. Call Verovio's `renderToTimemap()` once.  Verovio is the source of
 *      truth for note onsets, offsets, tempo changes, and measure boundaries
 *      because it correctly handles compound meter, repeats, ties, grace
 *      notes, anacruses, fermatas, etc.  Verovio 4.x emits `tstamp` in
 *      MILLISECONDS and `qstamp` in QUARTER NOTES.
 *   2. Parse MEI separately, ONLY for note metadata (pitch, partId,
 *      durationQuarters, instrument, dynamic).  We do NOT use the parsed
 *      `beat` field for timing — Verovio's tstamp wins.
 *   3. Match each parsed note to its tstamp by xml:id.  If the timemap is
 *      empty (e.g. MusicXML loaded directly), fall back to beat-based
 *      timing built from meter + BPM.
 *
 * Why "verovio first": the manual beat-based parser fails on:
 *   • compound meter where rest durations exceed the bar (3/8 with a
 *     dotted half-rest in the bass)
 *   • tied notes that span barlines
 *   • repeats unfolded into the timemap
 *   • tempo changes mid-piece
 * Verovio handles all of these natively.
 */

import type { VerovioToolkit } from "@/lib/verovio/toolkit";
import type {
  PlaybackTimeline,
  PlaybackEvent,
  DynamicEvent,
  PartInfo,
  InstrumentInfo,
  MeasureTimeMapEntry,
  NoteTimeMap,
  TempoEvent,
} from "../types";
import { parseMeiScore } from "./meiParser";
import { getInstrumentFamily } from "../instruments/instrumentFamilies";
import { getGmPatch } from "../instruments/gmPatchMap";
import { DYNAMIC_VELOCITY } from "../types";
import { v4 as uuid } from "uuid";

// ── Public API ────────────────────────────────────────────────────────────────

export type BuildTimelineOptions = {
  /** When false, omit per-note PlaybackEvents (still build measure map). */
  extractNoteTiming?: boolean;
  /** Default BPM if the score has no explicit tempo marking. */
  defaultBpm?: number;
  /** The canonical scoreId to embed in every event. */
  scoreId?: string;
};

// ── Verovio timemap parsing ──────────────────────────────────────────────────

interface VerovioTimemapEntry {
  tstamp?: number;        // milliseconds (Verovio 4.x)
  qstamp?: number;        // quarter-note units
  on?: string[];          // xml:ids that BEGIN at this tstamp
  off?: string[];         // xml:ids that END at this tstamp
  tempo?: number;         // BPM — present at tempo changes
}

interface VerovioTimemap {
  /** xml:id → onset in seconds */
  onsets: Map<string, number>;
  /** xml:id → offset in seconds */
  offsets: Map<string, number>;
  /** Tempo changes in time-order */
  tempoChanges: Array<{ timeSeconds: number; bpm: number }>;
  /** Total piece duration (last tstamp seen) in seconds */
  totalDurationSeconds: number;
  /** True if Verovio returned at least one entry with a positive tstamp */
  hasUsableData: boolean;
}

function callRenderToTimemap(tk: VerovioToolkit): VerovioTimemapEntry[] {
  let raw: unknown;
  try {
    raw = tk.renderToTimemap({ includeMeasures: true, includeRests: false });
  } catch (e) {
    console.warn("[buildTimeline] renderToTimemap threw:", e);
    return [];
  }
  if (!raw) return [];
  if (Array.isArray(raw)) return raw as VerovioTimemapEntry[];
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) ? (p as VerovioTimemapEntry[]) : [];
    } catch {
      return [];
    }
  }
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const inner = obj.timemap ?? obj.entries;
    if (Array.isArray(inner)) return inner as VerovioTimemapEntry[];
  }
  return [];
}

function parseVerovioTimemap(tk: VerovioToolkit): VerovioTimemap {
  const entries = callRenderToTimemap(tk);

  const onsets       = new Map<string, number>();
  const offsets      = new Map<string, number>();
  const tempoChanges: VerovioTimemap["tempoChanges"] = [];
  let   maxT = 0;
  let   sawPositive = false;

  for (const e of entries) {
    const tMs = typeof e.tstamp === "number" ? e.tstamp : null;
    if (tMs === null) continue;
    const tSec = tMs / 1000;
    if (tSec > 0) sawPositive = true;
    if (tSec > maxT) maxT = tSec;

    if (Array.isArray(e.on))  for (const id of e.on)  if (!onsets.has(id))  onsets.set(id,  tSec);
    if (Array.isArray(e.off)) for (const id of e.off) if (!offsets.has(id)) offsets.set(id, tSec);

    if (typeof e.tempo === "number") {
      tempoChanges.push({ timeSeconds: tSec, bpm: e.tempo });
    }
  }

  return {
    onsets, offsets, tempoChanges,
    totalDurationSeconds: maxT,
    hasUsableData: sawPositive && entries.length > 1,
  };
}

// ── Main entry point ─────────────────────────────────────────────────────────

/**
 * Build a PlaybackTimeline from a rendered MEI/MusicXML score.
 *
 * @param tk         A Verovio toolkit that has already loaded the score.
 * @param measureIds The xml:id strings of the rendered SVG measures.
 * @param meiSource  Raw MEI string. Pass "" if not available — note events
 *                   will be skipped, but Verovio's timemap still drives
 *                   measure timing.
 * @param opts       Optional overrides.
 */
export async function buildTimeline(
  tk: VerovioToolkit,
  measureIds: string[],
  meiSource: string,
  opts: BuildTimelineOptions = {}
): Promise<PlaybackTimeline> {
  const {
    extractNoteTiming = true,
    defaultBpm        = 120,
    scoreId           = uuid(),
  } = opts;

  // ── 1. Parse MEI for structure (parts, instruments, note metadata) ──────
  const parsedScore = meiSource.trim().startsWith("<")
    ? parseMeiScore(meiSource)
    : { parts: [], defaultBpm, beatsPerMeasure: 4, beatUnit: 4 };

  const bpm             = parsedScore.defaultBpm     || defaultBpm;
  const beatsPerMeasure = parsedScore.beatsPerMeasure ?? 4;
  const beatUnit        = parsedScore.beatUnit        ?? 4;

  // ── 2. Pull the canonical timemap from Verovio ──────────────────────────
  const verovio = parseVerovioTimemap(tk);

  // ── 3. Build parts + instruments ────────────────────────────────────────
  const primaryPartId = parsedScore.parts[0]?.id ?? "P1";

  const parts: PartInfo[] = parsedScore.parts.map((p) => ({
    id: p.id, name: p.name, instrument: p.instrument, muted: false, solo: false,
  }));
  if (parts.length === 0) {
    parts.push({ id: "P1", name: "Piano", instrument: "piano", muted: false, solo: false });
  }
  const instruments: InstrumentInfo[] = parts.map((p) => ({
    name: p.instrument,
    family: getInstrumentFamily(p.instrument),
    gmPatch: getGmPatch(p.instrument),
    isPercussion: getInstrumentFamily(p.instrument) === "percussion",
  }));

  // ── 4. Measure time map ─────────────────────────────────────────────────
  const measureTimeMap: MeasureTimeMapEntry[] = buildMeasureTimeMap(
    measureIds, verovio, bpm, primaryPartId, beatsPerMeasure, beatUnit
  );

  // Multi-part scores: extra parts share measure timing
  const allMeasureEntries: MeasureTimeMapEntry[] = [...measureTimeMap];
  if (parsedScore.parts.length > 1) {
    parsedScore.parts.slice(1).forEach((part) => {
      part.measures.forEach((m, idx) => {
        if (!allMeasureEntries.some((e) => e.measureId === m.id && e.partId === part.id)) {
          const ref = measureTimeMap[idx];
          if (ref) allMeasureEntries.push({ ...ref, measureId: m.id, partId: part.id });
        }
      });
    });
  }

  const sortedMeasureMap = [...allMeasureEntries].sort(
    (a, b) => a.startTimeSeconds - b.startTimeSeconds
  );
  const totalDurationSeconds =
    verovio.hasUsableData
      ? verovio.totalDurationSeconds
      : (sortedMeasureMap.at(-1)?.endTimeSeconds ?? 0);

  // ── 5. Per-note PlaybackEvents ──────────────────────────────────────────
  const events: PlaybackEvent[] = [];
  const noteTimeMap: NoteTimeMap = {};
  const qDurToSeconds = 60 / bpm;

  if (extractNoteTiming && parsedScore.parts.length > 0) {
    for (const part of parsedScore.parts) {
      const instrument = part.instrument;

      for (const measure of part.measures) {
        const measureEntry = measureTimeMap.find((m) => m.measureId === measure.id);
        const measureStart = measureEntry?.startTimeSeconds ?? 0;

        for (const note of measure.notes) {
          // Prefer Verovio onset; fall back to beat-based.
          const verovioOnset  = verovio.onsets.get(note.id);
          const verovioOffset = verovio.offsets.get(note.id);

          const startTimeSeconds = verovioOnset ?? (measureStart + (note.beat - 1) * qDurToSeconds);

          const durationSeconds =
            verovioOnset != null && verovioOffset != null && verovioOffset > verovioOnset
              ? verovioOffset - verovioOnset
              : note.durationQuarters * qDurToSeconds;

          const event: PlaybackEvent = {
            id: uuid(),
            scoreId,
            partId:    part.id,
            measureId: measure.id,
            noteId:    note.id,
            instrument,
            midiPitch: note.midiPitch,
            startTimeSeconds,
            durationSeconds,
            velocity:  DYNAMIC_VELOCITY[(note.dynamic ?? "mf") as keyof typeof DYNAMIC_VELOCITY]
                       ?? DYNAMIC_VELOCITY["mf"],
          };

          events.push(event);
          noteTimeMap[note.id] = startTimeSeconds;
        }
      }
    }
  }

  events.sort((a, b) => a.startTimeSeconds - b.startTimeSeconds);

  // Diagnostic — visible in the browser console
  const usingVerovio = verovio.hasUsableData;
  console.info(
    `[buildTimeline] ${usingVerovio ? "verovio" : "manual-fallback"}` +
    `  ${bpm} BPM  ${beatsPerMeasure}/${beatUnit}` +
    `  total=${totalDurationSeconds.toFixed(2)}s  events=${events.length}` +
    `  measures=${sortedMeasureMap.length}` +
    `  ${usingVerovio ? `(${verovio.onsets.size} verovio onsets)` : ""}`
  );
  if (events.length > 0) {
    console.info(
      "[buildTimeline] First 6 events:",
      events.slice(0, 6).map(e =>
        `${e.noteId} t=${e.startTimeSeconds.toFixed(3)}s dur=${e.durationSeconds.toFixed(3)}s pitch=${e.midiPitch}`
      )
    );
  }

  // ── 6. Tempo map ─────────────────────────────────────────────────────────
  const tempoMap: TempoEvent[] = verovio.tempoChanges.length > 0
    ? verovio.tempoChanges.map((tc, i) => ({
        bpm: tc.bpm,
        startTimeSeconds: tc.timeSeconds,
        measureId: i === 0 ? sortedMeasureMap[0]?.measureId : undefined,
        beat: 1,
      }))
    : [{ bpm, startTimeSeconds: 0, measureId: sortedMeasureMap[0]?.measureId, beat: 1 }];

  // TODO (Phase 6): per-staff dynamic markings
  const dynamicEvents: DynamicEvent[] = [];

  return {
    scoreId,
    events,
    tempoMap,
    dynamicEvents,
    measureTimeMap: sortedMeasureMap,
    noteTimeMap,
    totalDurationSeconds,
    parts,
    instruments,
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Build the measure time map.
 *
 * Strategy:
 *   - For each measureId, look up its onset in the Verovio timemap.
 *   - For end time, prefer the onset of measure[i+1] (avoids gaps from
 *     trailing rests being included).  Fall back to verovio.offsets.
 *   - If Verovio data is unavailable for a particular measure, fall back
 *     to manual beat-based timing.
 */
function buildMeasureTimeMap(
  measureIds: string[],
  verovio:    VerovioTimemap,
  bpm:        number,
  partId:     string,
  beatsPerMeasure: number,
  beatUnit:        number
): MeasureTimeMapEntry[] {
  const secondsPerQuarter   = 60 / bpm;
  const quarterPerMeasure   = beatsPerMeasure * (4 / beatUnit);
  const fallbackMeasureDur  = quarterPerMeasure * secondsPerQuarter;

  const entries: MeasureTimeMapEntry[] = measureIds.map((measureId, index) => {
    const verovioStart = verovio.onsets.get(measureId);
    const fallbackStart = index * fallbackMeasureDur;

    return {
      measureId,
      measureNumber:   index + 1,
      startTimeSeconds: verovioStart ?? fallbackStart,
      endTimeSeconds:   0, // patched below
      partId,
    };
  });

  // Fill end times from the next measure's start (most accurate)
  for (let i = 0; i < entries.length; i++) {
    const next  = entries[i + 1];
    const vEnd  = verovio.offsets.get(entries[i].measureId);
    if (next) {
      entries[i].endTimeSeconds = next.startTimeSeconds;
    } else if (vEnd != null && vEnd > entries[i].startTimeSeconds) {
      entries[i].endTimeSeconds = vEnd;
    } else {
      entries[i].endTimeSeconds = entries[i].startTimeSeconds + fallbackMeasureDur;
    }
  }

  return entries;
}

/** Find the measure that is active at a given time position. */
export function findMeasureAtTime(
  measureTimeMap: MeasureTimeMapEntry[],
  timeSeconds:    number
): MeasureTimeMapEntry | null {
  for (let i = measureTimeMap.length - 1; i >= 0; i--) {
    const entry = measureTimeMap[i];
    if (timeSeconds >= entry.startTimeSeconds && timeSeconds < entry.endTimeSeconds) {
      return entry;
    }
  }
  if (timeSeconds < 0) return measureTimeMap[0] ?? null;
  if (timeSeconds >= (measureTimeMap.at(-1)?.endTimeSeconds ?? 0)) {
    return measureTimeMap.at(-1) ?? null;
  }
  return null;
}

/**
 * Find ALL measures active at a given time (one per part for multi-staff scores).
 * Used by the playback cursor to span multiple staves vertically.
 */
export function findAllMeasuresAtTime(
  measureTimeMap: MeasureTimeMapEntry[],
  timeSeconds:    number
): MeasureTimeMapEntry[] {
  const matches: MeasureTimeMapEntry[] = [];
  const seenPart = new Set<string>();
  for (const entry of measureTimeMap) {
    if (seenPart.has(entry.partId)) continue;
    if (timeSeconds >= entry.startTimeSeconds && timeSeconds < entry.endTimeSeconds) {
      matches.push(entry);
      seenPart.add(entry.partId);
    }
  }
  return matches;
}
