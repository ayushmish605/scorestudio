/**
 * Minimal subset of the @coderline/alphatab public API that we rely on.
 *
 * Install the real package when you're ready to enable tab rendering:
 *   pnpm --filter web add @coderline/alphatab
 *
 * Once installed, delete this file and import from "@coderline/alphatab" directly.
 */

export interface AlphaTabSettings {
  core: {
    /** URL to the font directory (use CDN to avoid webpack complexity). */
    fontDirectory: string;
    /**
     * URL to the alphaTab web-worker script (use CDN).
     * alphaTab offloads parsing/layout to a worker for performance.
     */
    workerFile: string;
    /** Set to false to run in the main thread (simpler, but slower). */
    useWorkers: boolean;
  };
  display: {
    /** Scale factor for the rendered notation (1.0 = normal). */
    scale: number;
    /** Layout mode: "page" | "horizontal". */
    layoutMode: string;
  };
  player: {
    enablePlayer: boolean;
    soundFont?: string;
  };
}

export interface AlphaTabScore {
  title: string;
  artist: string;
  tracks: AlphaTabTrack[];
}

export interface AlphaTabTrack {
  name: string;
  index: number;
  isPercussion: boolean;
}

export interface AlphaTabApi {
  /** Load a score from raw bytes (Guitar Pro format). */
  load(data: Uint8Array, trackIndexes?: number[]): boolean;
  /** Load a score from a URL. */
  loadSong(song: AlphaTabScore): void;
  /** Render currently loaded score. */
  render(): void;
  /** Resize to fit container. */
  renderTracks(tracks: AlphaTabTrack[]): void;
  /** Event: fires when rendering is complete. */
  renderFinished: { on(handler: () => void): void };
  /** Event: fires when a score has been loaded. */
  scoreLoaded: { on(handler: (score: AlphaTabScore) => void): void };
  /** Destroy the API and release DOM resources. */
  destroy(): void;
}

export interface AlphaTabStatic {
  AlphaTabApi: new (
    container: HTMLElement,
    settings?: Partial<AlphaTabSettings>
  ) => AlphaTabApi;
  Settings: new () => AlphaTabSettings;
}

/** CDN base URL for @coderline/alphatab assets */
export const ALPHATAB_CDN =
  "https://cdn.jsdelivr.net/npm/@coderline/alphatab@1.3.1/dist/";
