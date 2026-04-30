# ScoreStudio Architecture

## Overview

ScoreStudio is a monorepo containing a Next.js web app, a FastAPI backend, shared TypeScript packages, and ML placeholder modules.

```
scorestudio/
├── apps/
│   ├── web/        — Next.js frontend
│   └── api/        — FastAPI backend
├── packages/
│   ├── shared/     — shared TypeScript types and Zod schemas
│   ├── score-core/ — score parsing and rendering abstractions
│   └── ui/         — shared UI component library (future)
├── ml/             — ML modules (future: YOLO, audio)
└── docs/           — architecture and design documentation
```

## Web App (`apps/web`)

A Next.js 15 application with:

- **Verovio rendering** — loads MEI/MusicXML scores and renders them as SVG
- **Measure selection** — click any measure to select it; visual highlight applied via SVG class manipulation
- **Annotation panel** — right-side panel shows per-measure annotations with type, text, and timestamp
- **localStorage persistence** — annotations saved locally during the prototype phase

### Key directories

| Path | Description |
|------|-------------|
| `src/app/` | Next.js App Router pages and layout |
| `src/components/` | React components (score, layout, ui) |
| `src/hooks/` | Custom hooks for Verovio, selection, annotations |
| `src/lib/verovio/` | Verovio toolkit, rendering, and measure extraction |
| `src/lib/storage/` | localStorage annotation persistence |
| `src/types/` | Local TypeScript types |

### Renderer abstraction

The app hides renderer-specific logic behind a `ScoreRenderer` interface:

```ts
export interface ScoreRenderer {
  render(input: ScoreDocument): Promise<string>;
  getMeasures(): RenderedMeasure[];
  selectMeasure?(measureId: string): void;
}
```

`VerovioRenderer` is the first concrete implementation. Future renderers (alphaTab, OSMD) can be added without changing the UI layer.

## API (`apps/api`)

A FastAPI backend with:

- `GET /health` — health check
- `GET /scores` — list scores
- `GET /scores/{id}` — get a score
- `POST /scores` — create a score
- `GET /scores/{id}/annotations` — list annotations for a score
- `POST /scores/{id}/annotations` — create an annotation

Currently uses in-memory storage. A PostgreSQL/Supabase backend with SQLAlchemy is the planned next step.

## Shared Packages

### `@scorestudio/shared`

Language-agnostic types and Zod validation schemas shared across the monorepo:
- `ScoreDocument`, `RenderedMeasure`, `ScoreAnnotation`
- `ScoreAnnotationSchema` for runtime validation

### `@scorestudio/score-core`

Score processing utilities:
- `parseScore` — detect source type and construct `ScoreDocument`
- `normalizeScore` — normalize before rendering
- `measureIndex` — build lookup maps from `RenderedMeasure[]`
- `annotations` — group, filter, sort annotations

## ML Modules

Placeholder directories for future ML work:

- `ml/yolo/` — YOLO-based computer vision
- `ml/audio/` — audio analysis and transcription
- `ml/notebooks/` — Jupyter notebooks

None of this is part of the MVP. See `docs/ml-roadmap.md` for the plan.

## Why Verovio First

Verovio is the most capable open-source music notation renderer available as a WASM library. It:

- Supports MEI natively (the most expressive music encoding format)
- Supports MusicXML
- Runs entirely in the browser with no server needed for rendering
- Produces clean SVG output with meaningful element IDs for interactivity

See `docs/renderer-comparison.md` for how it compares to other renderers.

## Why alphaTab is Optional

alphaTab specializes in Guitar Pro format and guitar tablature rendering. It's excellent for tab-based workflows but is a separate license (LGPL) and has a different API. It's worth adding later if ScoreStudio expands into guitar/bass tab workflows, but it's not needed for the core score viewer.
