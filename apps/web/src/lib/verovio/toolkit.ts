"use client";

// ── Verovio 4.x Toolkit interface ─────────────────────────────────────────────
// Verovio 4.x ships without TypeScript types, so we declare the surface we use.
export interface VerovioToolkit {
  setOptions(options: Record<string, unknown>): void;
  getOptions(): string;
  loadData(data: string): boolean;
  renderToSVG(page: number): string;
  getPageCount(): number;
  getMEI(options?: Record<string, unknown>): string;
  getElementAttr(xmlId: string): string;
  destroy(): void;

  // ── Timing / playback helpers ──────────────────────────────────────────
  /**
   * Returns JSON string with timing data for an element:
   * { realTimeOnsetMilliseconds, realTimeOffsetMilliseconds, scoreTimeOnset,
   *   scoreTimeOffset, scoreTimeDuration, scoreTimeTied }
   */
  getTimeForElement(xmlId: string): string;

  /**
   * Returns elements (as JSON) at the given millisecond position.
   * { notes: string[], chords: string[], rests: string[], measures: string[] }
   */
  getElementsAtTime(milliseconds: number): string;

  /** Render to a Base64-encoded MIDI string. */
  renderToMIDI(): string;

  /**
   * Render to a time map.
   * Verovio 4.x returns a JS array directly (not a JSON string), so the
   * return type is intentionally `unknown` — callers must handle both.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  renderToTimemap(options?: Record<string, unknown>): any;
}

// Internal shape of the verovio CJS bundle.
interface VerovioModuleShape {
  module: {
    // Emscripten sets calledRun = true after WASM initialises.
    calledRun?: boolean;
    onRuntimeInitialized: (() => void) | null;
  };
  toolkit: new () => VerovioToolkit;
}

let toolkitInstance: VerovioToolkit | null = null;
// One shared promise so concurrent callers await the same init.
let loadingPromise: Promise<VerovioToolkit> | null = null;

/**
 * Returns a singleton Verovio 4.x toolkit, lazily initialised.
 *
 * Dynamic import is intentional: Verovio's CJS bundle references `fs` / `path`
 * at module level. A top-level static import would break Next.js SSR even
 * inside "use client" files because Next pre-analyses module graphs on the
 * server. The dynamic import is only resolved when this function is first
 * called — which only ever happens inside a browser event handler.
 */
export async function getVerovioToolkit(): Promise<VerovioToolkit> {
  if (toolkitInstance) return toolkitInstance;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const imported: any = await import("verovio");
    const verovio = (imported.default ?? imported) as VerovioModuleShape;

    // Wait for the Emscripten WASM runtime to finish loading.
    // If calledRun is already true the WASM is ready and we skip the wait.
    await new Promise<void>((resolve, reject) => {
      const wasm = verovio.module;
      if (wasm.calledRun) {
        resolve();
        return;
      }

      const timeoutId = setTimeout(() => {
        reject(new Error("Verovio WASM initialisation timed out after 15 s"));
      }, 15_000);

      const previous = wasm.onRuntimeInitialized;
      wasm.onRuntimeInitialized = () => {
        clearTimeout(timeoutId);
        previous?.();
        resolve();
      };
    });

    const tk = new verovio.toolkit();
    toolkitInstance = tk;
    return tk;
  })();

  return loadingPromise;
}

/** Reset the singleton — useful when switching scores or testing. */
export function resetVerovioToolkit(): void {
  toolkitInstance?.destroy?.();
  toolkitInstance = null;
  loadingPromise = null;
}
