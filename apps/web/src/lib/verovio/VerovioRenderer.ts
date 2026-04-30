"use client";

import type { ScoreDocument, ScoreRenderer, RenderedMeasure, RendererType } from "@/types/score";
import type { VerovioToolkit } from "./toolkit";
import { getVerovioToolkit } from "./toolkit";
import { renderScoreToSVG } from "./render";
import { extractMeasures } from "./extractMeasures";

/**
 * Concrete Verovio implementation of the ScoreRenderer interface.
 *
 * Usage:
 *   const renderer = new VerovioRenderer();
 *   const svgPages = await renderer.render(scoreDocument);
 *   const measures = renderer.getMeasures();
 */
export class VerovioRenderer implements ScoreRenderer {
  readonly rendererType: RendererType = "verovio";
  private _measures: RenderedMeasure[] = [];
  private _svgPages: string[] = [];
  private _toolkit: VerovioToolkit | null = null;

  /** Access the underlying toolkit for timing queries (e.g. buildTimeline). */
  async getToolkit(): Promise<VerovioToolkit> {
    if (!this._toolkit) {
      this._toolkit = await getVerovioToolkit();
    }
    return this._toolkit;
  }

  async render(input: ScoreDocument): Promise<string> {
    this._toolkit = await getVerovioToolkit();
    this._svgPages = await renderScoreToSVG(input);
    // Return the first page SVG — multi-page handled by getSvgPages()
    return this._svgPages[0] ?? "";
  }

  getSvgPages(): string[] {
    return this._svgPages;
  }

  getMeasures(): RenderedMeasure[] {
    return this._measures;
  }

  /**
   * Call this after the SVG is inserted into the DOM to extract measure metadata.
   */
  extractMeasuresFromDOM(svgRoot: SVGSVGElement, page = 1): RenderedMeasure[] {
    const extracted = extractMeasures(svgRoot, page);
    this._measures = [...this._measures, ...extracted];
    return extracted;
  }

  selectMeasure(measureId: string): void {
    // No-op in the base renderer — visual selection is handled by the UI layer
    void measureId;
  }
}
