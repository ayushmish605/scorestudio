# Renderer Comparison

ScoreStudio uses a renderer abstraction so the core app is not locked to one notation rendering library.

## Current Renderer: Verovio

**Status: Primary renderer (implemented)**

[Verovio](https://www.verovio.org) is the first and currently only renderer in ScoreStudio.

| Property | Detail |
|----------|--------|
| Format support | MEI (native), MusicXML, ABC |
| Output | SVG |
| Deployment | WASM (browser) or CLI (server) |
| License | LGPL |
| Measure IDs | Preserved from source `xml:id` attributes |
| Interactivity | SVG element IDs map to score elements |

**Why Verovio first:**
- MEI is the most expressive open music encoding format, and Verovio is its reference implementation
- Clean SVG output with stable element IDs makes measure click handling straightforward
- Runs entirely in the browser — no server rendering needed
- Actively maintained by the RISM Digital Center and the MEI community

**Limitations:**
- Guitar Pro (`.gp`) format not supported
- Tab notation support is limited
- Large scores may require pagination

## Future Option: alphaTab

**Status: Planned for guitar/tab workflows**

[alphaTab](https://www.alphatab.net) is specialized for Guitar Pro format and tablature rendering.

| Property | Detail |
|----------|--------|
| Format support | Guitar Pro (.gp, .gpx, .gp5), MusicXML, alphaTeX |
| Output | Canvas or SVG |
| Deployment | JavaScript library |
| License | LGPL |
| Measure IDs | Available through its beat/measure API |

**When to add alphaTab:**
- If ScoreStudio expands to support Guitar Pro uploads
- If tab-specific rendering (strings, fret numbers) is needed
- For guitar/bass learners who work primarily from tabs

**How to add it:**
1. Implement `AlphaTabRenderer implements ScoreRenderer` in `apps/web/src/lib/alphatab/`
2. Add a renderer selector to the toolbar
3. Route `.gp` source type to `AlphaTabRenderer`

## Other Alternatives

### OpenSheetMusicDisplay (OSMD)

[OSMD](https://opensheetmusicdisplay.org) is a MusicXML renderer built on VexFlow.

| Property | Detail |
|----------|--------|
| Format support | MusicXML only |
| Output | SVG via VexFlow |
| License | MIT |

Not the primary path for ScoreStudio because it does not support MEI, and Verovio already handles MusicXML.

### VexFlow

[VexFlow](https://www.vexflow.com) is a low-level music notation rendering library.

| Property | Detail |
|----------|--------|
| Format support | Custom VexFlow data model |
| Output | Canvas or SVG |
| License | MIT |

VexFlow requires constructing the score data model manually — not suitable for loading MEI/MusicXML files directly. Could be used for dynamically generated notation (e.g., exercise generation) in the future.

## Renderer Abstraction

All renderers implement the same interface:

```ts
export interface ScoreRenderer {
  render(input: ScoreDocument): Promise<string>;
  getMeasures(): RenderedMeasure[];
  selectMeasure?(measureId: string): void;
}
```

UI components (`ScoreViewer`, `AnnotationPanel`, `useSelectedMeasure`) know nothing about Verovio or alphaTab — they work with `RenderedMeasure[]` and SVG strings only.
