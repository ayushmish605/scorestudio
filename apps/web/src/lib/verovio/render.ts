"use client";

import { getVerovioToolkit } from "./toolkit";
import type { ScoreDocument } from "@/types/score";

export type VerovioRenderOptions = {
  pageWidth?: number;
  pageHeight?: number;
  scale?: number;
  adjustPageWidth?: boolean;
  adjustPageHeight?: boolean;
};

const DEFAULTS: Required<VerovioRenderOptions> = {
  pageWidth: 2100,
  pageHeight: 0,
  scale: 40,
  adjustPageHeight: true,
  adjustPageWidth: false,
};

// Verovio's inputFrom strings for formats it doesn't auto-detect.
const INPUT_FROM: Partial<Record<ScoreDocument["sourceType"], string>> = {
  abc: "abc",
  pae: "pae",
};

/**
 * Renders a ScoreDocument to an array of per-page SVG strings via Verovio.
 *
 * Verovio auto-detects MEI and MusicXML.  For ABC and PAE the inputFrom
 * option must be set explicitly.
 */
export async function renderScoreToSVG(
  score: ScoreDocument,
  options: VerovioRenderOptions = {}
): Promise<string[]> {
  const tk = await getVerovioToolkit();
  const merged = { ...DEFAULTS, ...options };

  const verovioOptions: Record<string, unknown> = {
    pageWidth: merged.pageWidth,
    scale: merged.scale,
    adjustPageHeight: merged.adjustPageHeight,
    adjustPageWidth: merged.adjustPageWidth,
  };

  const inputFrom = INPUT_FROM[score.sourceType];
  if (inputFrom) verovioOptions.inputFrom = inputFrom;

  tk.setOptions(verovioOptions);

  const loaded = tk.loadData(score.content);
  if (!loaded) {
    throw new Error(
      `Verovio could not parse "${score.title}" as ${score.sourceType.toUpperCase()}. ` +
        "Check that the file is valid and not corrupted."
    );
  }

  const count = tk.getPageCount();
  const pages: string[] = [];
  for (let p = 1; p <= count; p++) pages.push(tk.renderToSVG(p));
  return pages;
}
