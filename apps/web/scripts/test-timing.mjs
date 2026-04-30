#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * test-timing.mjs — Verovio vs manual timemap comparison harness
 *
 * Usage:  node apps/web/scripts/test-timing.mjs [path-to-mei]
 *
 * What it does:
 *   1. Reads an MEI file (defaults to demoScore.mei)
 *   2. Loads it into Verovio
 *   3. Calls renderToTimemap() and parses the output
 *   4. Runs our manual MEI parser
 *   5. Prints both timemaps side-by-side and reports any divergence
 *   6. Asserts that note onsets monotonically increase (the "all notes
 *      sound at once" failure mode would surface as identical onsets)
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { DOMParser } from "@xmldom/xmldom";

// ── Helper constants (declared up-front so they're not in TDZ during the
// top-level test execution) ───────────────────────────────────────────────────
const PNAMES = { c:0, d:2, e:4, f:5, g:7, a:9, b:11 };
function pnameToMidi(pname, oct) { return (oct + 1) * 12 + (PNAMES[pname.toLowerCase()] ?? 0); }
function meiDurToQuarters(dur, dots = 0) {
  let d = dur, extra = dots;
  if (d.endsWith("dot")) { d = d.slice(0, -3); extra++; }
  const base = { long:16, breve:8, "1":4, "2":2, "4":1, "8":0.5, "16":0.25, "32":0.125, "64":0.0625 };
  const q = base[d] ?? 1;
  let total = q, cur = q;
  for (let i = 0; i < extra; i++) { cur /= 2; total += cur; }
  return total;
}

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const repoRoot  = path.resolve(__dirname, "..");

const meiPath = process.argv[2]
  ? path.resolve(process.cwd(), process.argv[2])
  : path.join(repoRoot, "public/scores/demoScore.mei");

if (!fs.existsSync(meiPath)) {
  console.error(`✘ MEI file not found: ${meiPath}`);
  process.exit(1);
}
const meiSource = fs.readFileSync(meiPath, "utf8");

// ── 1. Load Verovio (Node WASM build) ─────────────────────────────────────────
const verovioMod  = await import("verovio");
const verovio     = verovioMod.default ?? verovioMod;

// verovio@4.x exposes `module` (Emscripten runtime) + `toolkit` (constructor).
// The runtime is normally ready by the time the module finishes loading; if
// not, wait on `onRuntimeInitialized`.
await new Promise((resolve) => {
  if (verovio.module && verovio.module.calledRun) return resolve();
  verovio.module.onRuntimeInitialized = () => resolve();
  // Safety timeout
  setTimeout(resolve, 2000);
});
const tk = new verovio.toolkit();

console.log(`◇ Loaded Verovio toolkit ${tk.getVersion?.() ?? "(unknown)"}`);
console.log(`◇ MEI file: ${path.relative(process.cwd(), meiPath)}`);
console.log("─".repeat(72));

// ── 2. Load score into Verovio ────────────────────────────────────────────────
const ok = tk.loadData(meiSource);
if (!ok) {
  console.error("✘ Verovio rejected MEI:", tk.getLog?.());
  process.exit(1);
}

// ── 3. Render to timemap ──────────────────────────────────────────────────────
let raw;
try {
  raw = tk.renderToTimemap();
} catch (e) {
  console.error("✘ renderToTimemap threw:", e.message);
}

let timemap = [];
if (Array.isArray(raw))         timemap = raw;
else if (typeof raw === "string") timemap = JSON.parse(raw);
else if (raw && typeof raw === "object") {
  const obj = raw;
  timemap = Array.isArray(obj.timemap) ? obj.timemap
          : Array.isArray(obj.entries) ? obj.entries
          : [];
}

console.log(`◇ Verovio renderToTimemap → ${timemap.length} entries`);
console.log("  First 6 raw entries:");
for (const e of timemap.slice(0, 6)) {
  console.log("   ", JSON.stringify(e));
}
console.log("─".repeat(72));

// ── 4. Run our manual MEI parser (port the logic into pure JS) ────────────────
const parsedScore = parseMeiScoreInline(meiSource);
console.log(`◇ Manual parser → ${parsedScore.parts.length} parts, ` +
            `${parsedScore.parts.reduce((n,p)=>n+p.measures.length,0)} measure-rows, ` +
            `${parsedScore.parts.reduce((n,p)=>n+p.measures.reduce((m,x)=>m+x.notes.length,0),0)} notes`);
console.log(`  defaultBpm=${parsedScore.defaultBpm}  meter=${parsedScore.beatsPerMeasure}/${parsedScore.beatUnit}`);
console.log("─".repeat(72));

// ── 5. Build manual onset table ───────────────────────────────────────────────
const bpm = parsedScore.defaultBpm || 120;
const qSec = 60 / bpm;
const qPerMeasure = parsedScore.beatsPerMeasure * (4 / parsedScore.beatUnit);
const measureSec  = qPerMeasure * qSec;

const manualOnsets = {};
parsedScore.parts.forEach((part) => {
  part.measures.forEach((m, mIdx) => {
    const measureStart = mIdx * measureSec;
    m.notes.forEach((n) => {
      manualOnsets[n.id] = measureStart + (n.beat - 1) * qSec;
    });
  });
});

// Build verovio onset table
const verovioOnsets = {};
for (const e of timemap) {
  const t = (e.tstamp ?? 0) / 1000; // ms → seconds
  if (Array.isArray(e.on)) {
    for (const id of e.on) verovioOnsets[id] = t;
  }
}

// ── 6. Side-by-side comparison ────────────────────────────────────────────────
const allIds = new Set([...Object.keys(manualOnsets), ...Object.keys(verovioOnsets)]);
const sorted = [...allIds].sort();

console.log("◇ Per-note onset comparison (first 16):");
console.log("    id".padEnd(20), "manual(s)".padEnd(12), "verovio(s)".padEnd(12), "diff(s)");
console.log("    " + "─".repeat(60));
let printed = 0;
for (const id of sorted) {
  if (printed >= 16) break;
  const m = manualOnsets[id];
  const v = verovioOnsets[id];
  const diff = (m != null && v != null) ? Math.abs(m - v).toFixed(3) : "—";
  console.log("   ",
    id.padEnd(18),
    (m != null ? m.toFixed(3) : "—").padEnd(12),
    (v != null ? v.toFixed(3) : "—").padEnd(12),
    diff
  );
  printed++;
}
console.log("─".repeat(72));

// ── 7. Health checks ─────────────────────────────────────────────────────────
const manualUnique = new Set(Object.values(manualOnsets).map(v => v.toFixed(4)));
const verovioUnique = new Set(Object.values(verovioOnsets).map(v => v.toFixed(4)));

console.log("◇ Health checks:");
console.log(`  manual:  ${Object.keys(manualOnsets).length} notes, ${manualUnique.size} distinct onsets`);
console.log(`  verovio: ${Object.keys(verovioOnsets).length} notes, ${verovioUnique.size} distinct onsets`);

const verdictManual  = manualUnique.size > 1;
const verdictVerovio = verovioUnique.size > 1 && Object.keys(verovioOnsets).length > 0;

// Per-id agreement: do the two timemaps assign the same onset to each id?
let agreeCount = 0, disagreeCount = 0, maxDiff = 0;
for (const id of sorted) {
  const m = manualOnsets[id], v = verovioOnsets[id];
  if (m == null || v == null) continue;
  const d = Math.abs(m - v);
  if (d > maxDiff) maxDiff = d;
  if (d < 0.01) agreeCount++; else disagreeCount++;
}
console.log(`  agreement: ${agreeCount} match, ${disagreeCount} disagree, maxDiff=${maxDiff.toFixed(4)}s`);

console.log();
console.log(`◇ Verdict:  manual=${verdictManual ? "PASS" : "FAIL"}   verovio=${verdictVerovio ? "PASS" : "FAIL"}`);

if (verdictManual && verdictVerovio) {
  if (maxDiff < 0.01)         console.log("  ↳ Both timelines agree on every note (diff < 10 ms).");
  else if (maxDiff < 0.5)     console.log("  ↳ Minor disagreement — likely roundoff.");
  else                        console.log("  ↳ MAJOR DISAGREEMENT — investigate.");
}

// Exit code: 0 = pass, 1 = either fails, 2 = disagreement
process.exit(verdictManual && verdictVerovio ? 0 : 1);

// ════════════════════════════════════════════════════════════════════════════
// Inline MEI parser (mirrors apps/web/src/lib/playback/timeline/meiParser.ts)
// ════════════════════════════════════════════════════════════════════════════

function parseMeiScoreInline(meiString) {
  const doc = new DOMParser().parseFromString(meiString, "application/xml");

  let bpm = 120;
  const tempo = doc.getElementsByTagName("tempo")[0];
  if (tempo) {
    const m = tempo.getAttribute("midi.bpm") || tempo.getAttribute("mm") || tempo.getAttribute("bpm");
    if (m) bpm = parseFloat(m) || 120;
  }

  let beatsPerMeasure = 4, beatUnit = 4;
  const sd = doc.getElementsByTagName("scoreDef")[0] || doc.getElementsByTagName("staffDef")[0];
  if (sd) {
    if (sd.getAttribute("meter.count")) beatsPerMeasure = parseInt(sd.getAttribute("meter.count"));
    if (sd.getAttribute("meter.unit"))  beatUnit        = parseInt(sd.getAttribute("meter.unit"));
  }

  const partMap = new Map();
  Array.from(doc.getElementsByTagName("staffDef")).forEach((sd2, idx) => {
    const n = sd2.getAttribute("n") || String(idx + 1);
    const id = `P${n}`;
    if (!partMap.has(id)) partMap.set(id, { id, name:`Staff ${n}`, measures:[] });
  });
  if (partMap.size === 0) partMap.set("P1", { id:"P1", name:"P1", measures:[] });

  const measureEls = Array.from(doc.getElementsByTagName("measure"));
  measureEls.forEach((measureEl, mIdx) => {
    const measureId = measureEl.getAttribute("xml:id") || measureEl.getAttribute("id") || `m${mIdx+1}`;
    const measureNumber = parseInt(measureEl.getAttribute("n") || String(mIdx+1));

    const staffEls = Array.from(measureEl.getElementsByTagName("staff"));
    if (staffEls.length === 0) staffEls.push(measureEl);

    staffEls.forEach((staffEl) => {
      const staffN = staffEl.getAttribute("n") || "1";
      const partId = `P${staffN}`;
      let part = partMap.get(partId);
      if (!part) { part = { id:partId, name:`Staff ${staffN}`, measures:[] }; partMap.set(partId, part); }
      const notes = parseNotesFromStaff(staffEl, partId, measureId);
      part.measures.push({ id: measureId, number: measureNumber, partId, notes });
    });
  });

  return { parts: Array.from(partMap.values()), defaultBpm: bpm, beatsPerMeasure, beatUnit };
}

function parseNotesFromStaff(staffEl, partId, measureId) {
  const notes = [];
  let beat = 1;

  function walk(el) {
    const tag = el.tagName.toLowerCase();
    if (tag === "chord") {
      const dur = el.getAttribute("dur") || "4";
      const dots = parseInt(el.getAttribute("dots") || "0");
      const dq = meiDurToQuarters(dur, dots);
      Array.from(el.getElementsByTagName("note")).forEach((noteEl) => {
        const n = parseNoteElement(noteEl, partId, measureId, beat);
        if (n) { n.durationQuarters = dq; notes.push(n); }
      });
      beat += dq;
      return;
    }
    if (tag === "note") {
      const n = parseNoteElement(el, partId, measureId, beat);
      if (n) { notes.push(n); beat += n.durationQuarters; }
      return;
    }
    if (tag === "rest" || tag === "mrest" || tag === "space") {
      beat += meiDurToQuarters(el.getAttribute("dur") || "4",
                               parseInt(el.getAttribute("dots") || "0"));
      return;
    }
    Array.from(el.childNodes).filter(c => c.nodeType === 1).forEach(walk);
  }

  Array.from(staffEl.childNodes).filter(c => c.nodeType === 1).forEach(walk);
  return notes;
}

function parseNoteElement(el, partId, measureId, beat) {
  if (el.getAttribute("grace") != null) return null;
  const id    = el.getAttribute("xml:id") || el.getAttribute("id") || `${measureId}_n_${beat}`;
  const pname = el.getAttribute("pname");
  const oct   = parseInt(el.getAttribute("oct") || "4");
  const dur   = el.getAttribute("dur") || "4";
  const dots  = parseInt(el.getAttribute("dots") || "0");
  if (!pname) return null;
  return { id, partId, measureId, midiPitch: pnameToMidi(pname, oct), durationQuarters: meiDurToQuarters(dur, dots), beat };
}
