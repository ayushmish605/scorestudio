export type ScoreSourceType = "mei" | "musicxml" | "abc" | "gp" | "unknown";

export type ScoreDocument = {
  id: string;
  title: string;
  composer?: string;
  sourceType: ScoreSourceType;
  content: string;
};

export type RenderedMeasure = {
  measureId: string;
  page: number;
  svgElementId: string;
  bbox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
};

export interface ScoreRenderer {
  render(input: ScoreDocument): Promise<string>;
  getMeasures(): RenderedMeasure[];
  selectMeasure?(measureId: string): void;
}
