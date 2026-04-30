"use client";

import { v4 as uuidv4 } from "uuid";
import type { ScoreDocument } from "@/types/score";
import {
  getExtension,
  detectSourceType,
  isAlphaTabFormat,
} from "./detectFormat";
import { loadMxlFile } from "./mxlLoader";
import { midiToMusicXml } from "./midiConverter";

export type LoadResult =
  | { ok: true; document: ScoreDocument; renderer: "verovio" | "alphatab" }
  | { ok: false; error: string };

/**
 * Central file → ScoreDocument loader.
 *
 * Handles all supported formats, converting as needed:
 *  - MEI / MusicXML / ABC / PAE  → direct Verovio render
 *  - .mxl (compressed MusicXML)  → JSZip decompress → Verovio
 *  - .mid / .midi                → @tonejs/midi → basic MusicXML → Verovio
 *  - .gp / .gpx / .gp3-5        → base64-encoded → alphaTab render
 */
export async function loadScoreFile(file: File): Promise<LoadResult> {
  const ext = getExtension(file.name);
  const title = file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");

  try {
    // ── Guitar Pro → alphaTab ───────────────────────────────────────────────
    if ([".gp", ".gpx", ".gp3", ".gp4", ".gp5"].includes(ext)) {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      // Encode as base64 so it can travel as a string through ScoreDocument.
      const base64 = btoa(String.fromCharCode(...bytes));
      return {
        ok: true,
        renderer: "alphatab",
        document: {
          id: uuidv4(),
          title,
          sourceType: "gp",
          content: base64,
        },
      };
    }

    // ── Compressed MusicXML (.mxl) ──────────────────────────────────────────
    if (ext === ".mxl") {
      const buffer = await file.arrayBuffer();
      const musicxml = await loadMxlFile(buffer);
      return {
        ok: true,
        renderer: "verovio",
        document: {
          id: uuidv4(),
          title,
          sourceType: "musicxml",
          content: musicxml,
        },
      };
    }

    // ── MIDI → basic MusicXML ───────────────────────────────────────────────
    if (ext === ".mid" || ext === ".midi") {
      const buffer = await file.arrayBuffer();
      const musicxml = await midiToMusicXml(buffer, file.name);
      return {
        ok: true,
        renderer: "verovio",
        document: {
          id: uuidv4(),
          title: `${title} (MIDI import)`,
          sourceType: "musicxml",
          content: musicxml,
        },
      };
    }

    // ── Text-based formats ──────────────────────────────────────────────────
    const content = await file.text();
    const sourceType = detectSourceType(ext, content);

    if (sourceType === "unknown") {
      return {
        ok: false,
        error:
          `"${file.name}" is not a recognised score format. ` +
          "Supported: MEI, MusicXML (.xml/.musicxml/.mxl), ABC, MIDI, Guitar Pro (.gp/.gpx).",
      };
    }

    return {
      ok: true,
      renderer: isAlphaTabFormat(sourceType) ? "alphatab" : "verovio",
      document: {
        id: uuidv4(),
        title,
        sourceType,
        content,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : `Failed to load "${file.name}".`,
    };
  }
}
