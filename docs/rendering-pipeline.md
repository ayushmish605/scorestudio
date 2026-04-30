# Rendering Pipeline

This document describes how a score travels from raw input to an interactive SVG in the browser.

## Pipeline Stages

```
MEI / MusicXML input
  ↓
ScoreDocument construction
  ↓
normalizeScore()
  ↓
VerovioRenderer.render()
  ↓
Verovio WASM → SVG string(s)
  ↓
SVG injected into DOM (dangerouslySetInnerHTML)
  ↓
extractMeasures(svgRoot) → RenderedMeasure[]
  ↓
Click listeners attached via event delegation
  ↓
getMeasureIdFromClickTarget() on click
  ↓
selectedMeasureId state updated
  ↓
CSS class applied to SVG element (measure-selected)
  ↓
AnnotationPanel re-renders for the selected measure
```

## Stage Details

### 1. ScoreDocument construction

A `ScoreDocument` object is created from a file or URL:

```ts
type ScoreDocument = {
  id: string;
  title: string;
  composer?: string;
  sourceType: "mei" | "musicxml" | "abc" | "gp" | "unknown";
  content: string;
};
```

The `detectSourceType()` function in `packages/score-core` identifies the format from the content string.

### 2. Normalize

`normalizeScore()` is currently a pass-through. Future work includes:
- ABC → MEI conversion
- MusicXML normalization
- Transposition utilities

### 3. Verovio WASM rendering

`renderScoreToSVG(score)` in `apps/web/src/lib/verovio/render.ts`:

1. Loads the Verovio WASM module lazily (client-side only, never on the server)
2. Calls `tk.setOptions()` with page width, scale, and layout settings
3. Calls `tk.loadData(score.content)` to parse the score
4. Calls `tk.renderToSVG(page)` for each page to get SVG strings

### 4. SVG injection

The SVG strings are injected into the DOM using `dangerouslySetInnerHTML` in `ScoreViewer.tsx`. This is safe here because the content comes from Verovio, not from user input.

### 5. Measure extraction

After the SVG is mounted, `extractMeasures(svgRoot)` queries `g.measure` elements. Verovio marks each measure group with:
- `class="measure"`
- `id` matching the MEI `xml:id` attribute

Each element is mapped to a `RenderedMeasure` with its SVG bounding box.

### 6. Click handling

Event delegation on the score container intercepts clicks. `getMeasureIdFromClickTarget()` walks up the DOM from the click target to find the nearest `.measure` ancestor.

### 7. Visual selection

`useSelectedMeasure` applies `class="measure-selected"` to the selected SVG element. This triggers the highlight styles defined in `globals.css` without a React re-render.

### 8. Annotation panel

When `selectedMeasureId` changes, `useMeasureAnnotations` filters the full annotation list to the selected measure and passes them to `AnnotationPanel`.

## SSR Safety

Verovio uses WebAssembly and accesses `window`. It must **never** be imported at the module level in Next.js. The `getVerovioToolkit()` function in `lib/verovio/toolkit.ts` uses a dynamic `import("verovio")` inside an async function, ensuring it only runs client-side.

All Verovio-dependent code is wrapped in `"use client"` directives.
