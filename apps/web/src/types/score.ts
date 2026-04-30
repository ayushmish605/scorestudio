export type ScoreSourceType =
  | "mei"
  | "musicxml"
  | "abc"
  | "pae"
  | "gp"
  | "midi"
  | "unknown";

export type ScoreDocument = {
  id: string;
  title: string;
  composer?: string;
  sourceType: ScoreSourceType;
  /** Raw text content (MEI / MusicXML / ABC) or base64 for binary formats. */
  content: string;
};

export type RenderedMeasure = {
  measureId: string;
  page: number;
  svgElementId: string;
  bbox?: { x: number; y: number; width: number; height: number };
};

// ── Renderer abstraction ───────────────────────────────────────────────────────

export type RendererType = "verovio" | "alphatab";

/**
 * Common interface all score renderers must implement.
 *
 * Verovio renders to SVG strings (returned from `render`).
 * alphaTab renders to a DOM container (`renderToDom`) and returns "" from `render`.
 */
export interface ScoreRenderer {
  readonly rendererType: RendererType;
  render(input: ScoreDocument): Promise<string>;
  /** DOM-based rendering for renderers that manage their own canvas (alphaTab). */
  renderToDom?(container: HTMLElement, input: ScoreDocument): Promise<void>;
  getMeasures(): RenderedMeasure[];
  selectMeasure?(measureId: string): void;
  destroy?(): void;
}
