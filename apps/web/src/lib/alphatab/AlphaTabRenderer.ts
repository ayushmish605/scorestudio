"use client";

import type {
  AlphaTabApi,
  AlphaTabSettings,
  AlphaTabStatic,
} from "./types";
import { ALPHATAB_CDN } from "./types";
import type {
  ScoreDocument,
  ScoreRenderer,
  RenderedMeasure,
  RendererType,
} from "@/types/score";

/**
 * alphaTab implementation of ScoreRenderer.
 *
 * alphaTab renders Guitar Pro / tab notation directly to a DOM container
 * (canvas or SVG), so `render()` is a no-op that returns "".
 * Use `renderToDom(container, score)` instead.
 *
 * ## Enabling this renderer
 *
 * 1. Install the package:
 *      pnpm --filter web add @coderline/alphatab
 *
 * 2. Remove the dynamic CDN import comment and uncomment the static import:
 *      import { AlphaTabApi, Settings } from "@coderline/alphatab";
 *
 * 3. Optionally configure local font/worker files instead of CDN
 *    (requires copying files to /public and webpack config changes).
 *
 * ## Supported formats
 * Guitar Pro 3–5 (.gp3/.gp4/.gp5), Guitar Pro 6 (.gpx), Guitar Pro 7+ (.gp)
 */
export class AlphaTabRenderer implements ScoreRenderer {
  readonly rendererType: RendererType = "alphatab";

  private _api: AlphaTabApi | null = null;
  private _measures: RenderedMeasure[] = [];

  /** No-op for alphaTab — it renders to DOM, not SVG strings. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async render(_score: ScoreDocument): Promise<string> {
    return "";
  }

  /**
   * Initialise alphaTab inside `container` and load the score.
   * The score content must be a base64-encoded Guitar Pro file.
   */
  async renderToDom(
    container: HTMLElement,
    input: ScoreDocument
  ): Promise<void> {
    // Dynamically load @coderline/alphatab so it is never bundled for SSR.
    // TODO: once you run `pnpm --filter web add @coderline/alphatab`,
    //       replace this import with:
    //         import { AlphaTabApi, Settings } from "@coderline/alphatab";
    let alphaTab: AlphaTabStatic;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      alphaTab = (await import("@coderline/alphatab" as string)) as any;
    } catch {
      throw new Error(
        "alphaTab is not installed. Run: pnpm --filter web add @coderline/alphatab"
      );
    }

    const settings: Partial<AlphaTabSettings> = {
      core: {
        fontDirectory: `${ALPHATAB_CDN}font/`,
        workerFile: `${ALPHATAB_CDN}alphaTab.worker.mjs`,
        useWorkers: true,
      },
      display: {
        scale: 1.0,
        layoutMode: "page",
      },
      player: {
        enablePlayer: false,
      },
    };

    this._api = new alphaTab.AlphaTabApi(container, settings);

    // Decode base64 GP bytes and load them.
    const binaryStr = atob(input.content);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

    this._api.load(bytes);
  }

  getMeasures(): RenderedMeasure[] {
    return this._measures;
  }

  destroy(): void {
    this._api?.destroy();
    this._api = null;
    this._measures = [];
  }
}
