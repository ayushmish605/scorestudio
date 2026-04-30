"use client";

/**
 * Minimal MEI document parser.
 *
 * Extracts note pitch, duration, and part/measure structure from an MEI
 * string so buildTimeline can create PlaybackEvents with real MIDI pitches.
 *
 * Only handles the common subset of MEI used by Verovio output:
 *   - <note pname="g" oct="4" dur="4" xml:id="...">
 *   - <rest dur="4" xml:id="...">
 *   - <chord> containing <note> elements (chord onset = first note onset)
 *   - <staff> and <layer> within <measure>
 *   - <part> / <staffDef> for part identification
 *
 * Does NOT yet handle:
 *   - Multiple voices / cross-staff beaming
 *   - Grace notes (skipped for now)
 *   - Ties across measures (treated as two separate notes)
 *   - Complex tuplets
 */

// ── Types ─────────────────────────────────────────────────────────────────────

export type ParsedNote = {
  id: string;
  partId: string;
  measureId: string;
  /** MIDI pitch 0–127 */
  midiPitch: number;
  /** Score duration in quarter-note units (e.g. 1 = quarter, 0.5 = eighth) */
  durationQuarters: number;
  /** 1-based beat position within the measure */
  beat: number;
  dynamic?: string;
  articulation?: string;
};

export type ParsedMeasure = {
  id: string;
  number: number;
  partId: string;
  notes: ParsedNote[];
};

export type ParsedPart = {
  id: string;
  name: string;
  instrument: string;
  measures: ParsedMeasure[];
};

export type ParsedScore = {
  parts: ParsedPart[];
  defaultBpm: number;
  /** Beats per measure (meter numerator), e.g. 3 for 3/4. */
  beatsPerMeasure: number;
  /** Beat unit denominator, e.g. 4 for quarter-note beat. */
  beatUnit: number;
};

// ── Note pitch conversion ─────────────────────────────────────────────────────

const PNAME_TO_SEMITONE: Record<string, number> = {
  c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11,
};

function meiNoteToMidi(
  pname: string,
  oct: number,
  accid?: string | null
): number {
  const semitone = PNAME_TO_SEMITONE[pname.toLowerCase()] ?? 0;
  const base = (oct + 1) * 12 + semitone;
  if (accid === "s" || accid === "#") return base + 1;
  if (accid === "f" || accid === "b") return base - 1;
  if (accid === "x") return base + 2; // double sharp
  if (accid === "ff") return base - 2; // double flat
  return base;
}

// ── Duration conversion ───────────────────────────────────────────────────────

/** Convert MEI dur attribute to quarter-note units. */
function meiDurToQuarters(dur: string, dots = 0): number {
  // Handle non-standard Verovio shorthand: "2dot" → dur="2" dots=1
  let d = dur;
  let extraDots = dots;
  if (d.endsWith("dot")) {
    d = d.slice(0, -3);   // "2dot" → "2"
    extraDots += 1;
  }

  const base: Record<string, number> = {
    long: 16, breve: 8, "1": 4, "2": 2, "4": 1,
    "8": 0.5, "16": 0.25, "32": 0.125, "64": 0.0625,
  };
  const q = base[d] ?? 1;

  // Each dot adds half the previous note value
  let total = q;
  let current = q;
  for (let i = 0; i < extraDots; i++) {
    current /= 2;
    total += current;
  }
  return total;
}

// ── Main parser ──────────────────────────────────────────────────────────────

/**
 * Parse a Verovio-generated or well-formed MEI string into a simplified
 * structure suitable for building a PlaybackTimeline.
 */
export function parseMeiScore(meiString: string): ParsedScore {
  const parser = new DOMParser();
  const doc = parser.parseFromString(meiString, "application/xml");

  const parserError = doc.querySelector("parsererror");
  if (parserError) {
    console.warn("[meiParser] XML parse error, returning empty score");
    return { parts: [], defaultBpm: 120, beatsPerMeasure: 4, beatUnit: 4 };
  }

  // Extract BPM from first <tempo> element
  let defaultBpm = 120;
  const tempoEl = doc.querySelector("tempo");
  if (tempoEl) {
    const mmAttr =
      tempoEl.getAttribute("midi.bpm") ??
      tempoEl.getAttribute("mm") ??
      tempoEl.getAttribute("bpm");
    if (mmAttr) defaultBpm = parseFloat(mmAttr) || 120;
  }

  // Extract time signature from <scoreDef> or first <staffDef>
  let beatsPerMeasure = 4;
  let beatUnit = 4;
  const scoreDefEl =
    doc.querySelector("scoreDef") ?? doc.querySelector("staffDef");
  if (scoreDefEl) {
    const cnt = scoreDefEl.getAttribute("meter.count");
    const unit = scoreDefEl.getAttribute("meter.unit");
    if (cnt) beatsPerMeasure = parseInt(cnt, 10) || 4;
    if (unit) beatUnit = parseInt(unit, 10) || 4;
  }

  // Build part list from <staffDef> elements
  const staffDefs = Array.from(doc.querySelectorAll("staffDef"));
  const partMap = new Map<string, ParsedPart>();

  staffDefs.forEach((staffDef, idx) => {
    const n = staffDef.getAttribute("n") ?? String(idx + 1);
    const partId = `P${n}`;
    const instrument =
      staffDef.getAttribute("midi.instrname") ??
      staffDef.getAttribute("label") ??
      "piano";
    const name =
      staffDef.getAttribute("label") ??
      staffDef.getAttribute("label.abbr") ??
      instrument;

    if (!partMap.has(partId)) {
      partMap.set(partId, { id: partId, name, instrument: instrument.toLowerCase(), measures: [] });
    }
  });

  // Fallback: ensure we have at least one part
  if (partMap.size === 0) {
    partMap.set("P1", { id: "P1", name: "Piano", instrument: "piano", measures: [] });
  }

  // Parse each <measure>
  const measureEls = Array.from(doc.querySelectorAll("measure"));
  measureEls.forEach((measureEl, mIdx) => {
    const measureId =
      measureEl.getAttribute("xml:id") ??
      measureEl.getAttribute("id") ??
      `m${mIdx + 1}`;
    const measureNumber = parseInt(measureEl.getAttribute("n") ?? String(mIdx + 1), 10);

    // Process staves within the measure
    const staffEls = Array.from(measureEl.querySelectorAll("staff"));
    if (staffEls.length === 0) {
      // No explicit staff — treat the whole measure as one part
      staffEls.push(measureEl as unknown as Element);
    }

    staffEls.forEach((staffEl) => {
      const staffN = staffEl.getAttribute("n") ?? "1";
      const partId = `P${staffN}`;
      let part = partMap.get(partId);
      if (!part) {
        part = { id: partId, name: `Part ${staffN}`, instrument: "piano", measures: [] };
        partMap.set(partId, part);
      }

      const notes = parseNotesFromStaff(staffEl, partId, measureId);
      if (notes.length > 0 || measureEls.length > 0) {
        part.measures.push({ id: measureId, number: measureNumber, partId, notes });
      }
    });
  });

  return { parts: Array.from(partMap.values()), defaultBpm, beatsPerMeasure, beatUnit };
}

// ── Note extraction ──────────────────────────────────────────────────────────

function parseNotesFromStaff(
  staffEl: Element,
  partId: string,
  measureId: string
): ParsedNote[] {
  const notes: ParsedNote[] = [];
  let beat = 1;

  // Walk all children recursively to find note/rest/chord elements
  function walk(el: Element) {
    const tag = el.tagName.toLowerCase();

    if (tag === "chord") {
      // All notes in a chord share the same beat position
      const chordDur = el.getAttribute("dur") ?? "4";
      const chordDots = parseInt(el.getAttribute("dots") ?? "0", 10);
      const durationQ = meiDurToQuarters(chordDur, chordDots);

      Array.from(el.querySelectorAll("note")).forEach((noteEl) => {
        const note = parseNoteElement(noteEl, partId, measureId, beat);
        if (note) {
          note.durationQuarters = durationQ;
          notes.push(note);
        }
      });

      beat += durationQ;
      return; // Don't recurse into chord's children again
    }

    if (tag === "note") {
      const note = parseNoteElement(el, partId, measureId, beat);
      if (note) {
        notes.push(note);
        beat += note.durationQuarters;
      }
      return;
    }

    if (tag === "rest" || tag === "mrest" || tag === "space") {
      const dur = el.getAttribute("dur") ?? "4";
      const dots = parseInt(el.getAttribute("dots") ?? "0", 10);
      beat += meiDurToQuarters(dur, dots);
      return;
    }

    // Recurse into layers and beams
    Array.from(el.children).forEach(walk);
  }

  Array.from(staffEl.children).forEach(walk);
  return notes;
}

function parseNoteElement(
  el: Element,
  partId: string,
  measureId: string,
  beat: number
): ParsedNote | null {
  // Grace notes are skipped — they don't have a measured duration
  if (el.getAttribute("grace") != null) return null;

  const id =
    el.getAttribute("xml:id") ?? el.getAttribute("id") ?? `${measureId}_note_${beat}`;
  const pname = el.getAttribute("pname");
  const oct = parseInt(el.getAttribute("oct") ?? "4", 10);
  const dur = el.getAttribute("dur") ?? "4";
  const dots = parseInt(el.getAttribute("dots") ?? "0", 10);
  const accid =
    el.getAttribute("accid") ??
    el.getAttribute("accid.ges") ??
    el.querySelector("accid")?.getAttribute("accid");

  if (!pname) return null;

  return {
    id,
    partId,
    measureId,
    midiPitch: meiNoteToMidi(pname, oct, accid),
    durationQuarters: meiDurToQuarters(dur, dots),
    beat,
  };
}
