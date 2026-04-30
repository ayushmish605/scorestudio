import type { ScoreDocument, RenderedMeasure } from "@scorestudio/shared";

/**
 * Renderer abstraction interface.
 * Verovio is the first implementation. alphaTab or other renderers
 * can be added later by implementing this interface.
 */
export interface ScoreRenderer {
  render(input: ScoreDocument): Promise<string>;
  getMeasures(): RenderedMeasure[];
  selectMeasure?(measureId: string): void;
}

export type RendererType = "verovio" | "alphatab" | "osmd" | "vexflow";

export type RendererInfo = {
  type: RendererType;
  name: string;
  version: string;
  supportsFormats: ("mei" | "musicxml" | "abc" | "gp")[];
};
