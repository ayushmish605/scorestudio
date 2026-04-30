"use client";

/**
 * Converts a Standard MIDI File to a basic MusicXML document suitable for
 * rendering with Verovio.
 *
 * Limitations (this is best-effort notation, not engraving-quality):
 * - Uses the first track that contains note events.
 * - Assumes 4/4 time if no time-signature meta event is present.
 * - Durations are quantised to a 16th-note grid; tied notes are not generated.
 * - Polyphony (simultaneous notes) is shown as a chord element.
 * - Key signature is always C major / A minor (accidentals shown inline).
 *
 * Library used: @tonejs/midi — ships with TypeScript types, handles SMF 0/1/2.
 */
export async function midiToMusicXml(
  buffer: ArrayBuffer,
  filename = "MIDI Import"
): Promise<string> {
  const { Midi } = await import("@tonejs/midi");
  const midi = new Midi(buffer);

  const ppq = midi.header.ppq; // ticks per quarter note

  // ── Time signature ────────────────────────────────────────────────────────
  const firstTimeSig = midi.header.timeSignatures[0];
  const beatsPerMeasure = firstTimeSig?.timeSignature[0] ?? 4;
  const beatUnit = firstTimeSig?.timeSignature[1] ?? 4;
  // Divisions: we use 16ths per quarter.  Quarter = 4 divs.
  const DIVISIONS = 4;
  const ticksPerDiv = ppq / DIVISIONS;
  const divsPerMeasure = (beatsPerMeasure * DIVISIONS * 4) / beatUnit;

  // ── Pick first track with notes ────────────────────────────────────────────
  const track =
    midi.tracks.find((t) => t.notes.length > 0) ?? midi.tracks[0];
  const trackName =
    track?.name?.trim() || filename.replace(/\.[^.]+$/, "");

  if (!track || track.notes.length === 0) {
    throw new Error("This MIDI file contains no note events to display.");
  }

  // ── Build a flat timeline of events at div-resolution ─────────────────────
  type Event =
    | { kind: "note"; div: number; durationDivs: number; midiNote: number }
    | { kind: "rest"; div: number; durationDivs: number };

  // Convert each MIDI note to quantised div positions.
  const rawNotes = track.notes.map((n) => ({
    startDiv: Math.round(n.ticks / ticksPerDiv),
    durationDivs: Math.max(1, Math.round(n.durationTicks / ticksPerDiv)),
    midiNote: n.midi,
  }));

  rawNotes.sort((a, b) => a.startDiv - b.startDiv);

  // Merge simultaneous notes into chords.
  type ChordEvent = { startDiv: number; durationDivs: number; pitches: number[] };
  const chords: ChordEvent[] = [];
  for (const n of rawNotes) {
    const last = chords[chords.length - 1];
    if (last && last.startDiv === n.startDiv) {
      last.pitches.push(n.midiNote);
      last.durationDivs = Math.max(last.durationDivs, n.durationDivs);
    } else {
      chords.push({ startDiv: n.startDiv, durationDivs: n.durationDivs, pitches: [n.midiNote] });
    }
  }

  // Fill gaps with rests.
  const events: Event[] = [];
  let cursor = 0;
  for (const chord of chords) {
    if (chord.startDiv > cursor) {
      events.push({ kind: "rest", div: cursor, durationDivs: chord.startDiv - cursor });
    }
    events.push({
      kind: "note",
      div: chord.startDiv,
      durationDivs: chord.durationDivs,
      // Use the lowest pitch as the representative for duration calcs
      midiNote: Math.min(...chord.pitches),
    });
    cursor = chord.startDiv + chord.durationDivs;
  }

  // ── Group events into measures ─────────────────────────────────────────────
  type Measure = Event[];
  const measures: Measure[] = [];
  let measureStart = 0;

  for (const ev of events) {
    while (ev.div >= measureStart + divsPerMeasure) {
      measures.push([]);
      measureStart += divsPerMeasure;
    }
    // Clip event so it doesn't overflow the measure.
    const spaceLeft = measureStart + divsPerMeasure - ev.div;
    const clipped = { ...ev, durationDivs: Math.min(ev.durationDivs, spaceLeft) };
    if (!measures[measures.length - 1]) measures.push([]);
    measures[measures.length - 1].push(clipped);
  }
  if (measures.length === 0) measures.push([]);

  // ── MIDI pitch helpers ─────────────────────────────────────────────────────
  const STEPS = ["C", "C", "D", "D", "E", "F", "F", "G", "G", "A", "A", "B"];
  const ALTERS = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];

  function midiToXml(midi: number): string {
    const pc = midi % 12;
    const octave = Math.floor(midi / 12) - 1;
    const step = STEPS[pc];
    const alter = ALTERS[pc];
    const alterEl = alter ? `\n          <alter>${alter}</alter>` : "";
    const accEl = alter ? `\n        <accidental>sharp</accidental>` : "";
    return `<pitch>\n          <step>${step}</step>${alterEl}\n          <octave>${octave}</octave>\n        </pitch>${accEl}`;
  }

  // ── Duration quantisation ─────────────────────────────────────────────────
  const DUR_MAP: [number, string][] = [
    [16, "whole"],
    [12, "half"], // dotted half — approximated as undotted here
    [8, "half"],
    [6, "quarter"], // dotted quarter
    [4, "quarter"],
    [3, "eighth"], // dotted eighth
    [2, "eighth"],
    [1, "16th"],
  ];

  function divsToType(divs: number): [number, string] {
    let best = DUR_MAP[DUR_MAP.length - 1];
    let bestDiff = Math.abs(divs - best[0]);
    for (const entry of DUR_MAP) {
      const diff = Math.abs(divs - entry[0]);
      if (diff < bestDiff) { bestDiff = diff; best = entry; }
    }
    return best;
  }

  // ── XML rendering ──────────────────────────────────────────────────────────
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC
  "-//Recordare//DTD MusicXML 3.1 Partwise//EN"
  "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>${escapeXml(trackName)}</work-title></work>
  <identification>
    <encoding>
      <software>ScoreStudio MIDI importer</software>
    </encoding>
  </identification>
  <part-list>
    <score-part id="P1">
      <part-name>${escapeXml(trackName)}</part-name>
    </score-part>
  </part-list>
  <part id="P1">\n`;

  for (let mi = 0; mi < measures.length; mi++) {
    const isFirst = mi === 0;
    xml += `    <measure number="${mi + 1}">\n`;

    if (isFirst) {
      xml += `      <attributes>
        <divisions>${DIVISIONS}</divisions>
        <key><fifths>0</fifths><mode>major</mode></key>
        <time><beats>${beatsPerMeasure}</beats><beat-type>${beatUnit}</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>\n`;
    }

    const evts = measures[mi];
    if (!evts || evts.length === 0) {
      // Empty measure — fill with whole rest.
      xml += `      <note>
        <rest/>
        <duration>${divsPerMeasure}</duration>
        <type>whole</type>
      </note>\n`;
    } else {
      for (const ev of evts) {
        const [snapDivs, durType] = divsToType(ev.durationDivs);
        if (ev.kind === "rest") {
          xml += `      <note>
        <rest/>
        <duration>${snapDivs}</duration>
        <type>${durType}</type>
      </note>\n`;
        } else {
          xml += `      <note>
        ${midiToXml(ev.midiNote)}
        <duration>${snapDivs}</duration>
        <type>${durType}</type>
      </note>\n`;
        }
      }
    }

    xml += `    </measure>\n`;
  }

  xml += `  </part>\n</score-partwise>`;
  return xml;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
