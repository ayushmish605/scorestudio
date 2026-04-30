# ScoreStudio

ScoreStudio is an interactive music score viewer and annotation platform. It starts with Verovio-powered score rendering, measure selection, highlighting, and measure-specific annotations, with a long-term path toward tutorial extraction, playback synchronization, and ML-assisted transcription.

## MVP Features

- Render MEI/MusicXML scores in the browser using Verovio
- Click any measure directly on the score to select it
- Visual highlight applied to the selected measure
- Add per-measure annotations with type labels (Note, Technique, Theory, Performance, Question)
- View, expand, and delete annotations in a right-side panel
- Annotations saved to `localStorage` during the prototype phase

## Long-Term Vision

- Tutorial video alignment with score measures
- Playback synchronization and cursor tracking
- Guitar/piano technique annotations
- YOLO-based visual analysis of performance videos
- Audio/video-to-score transcription
- Multi-renderer support (Verovio + alphaTab)

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS |
| Score rendering | Verovio (WASM) |
| Backend | FastAPI (Python) |
| Validation | Zod (TS), Pydantic (Python) |
| Monorepo | pnpm workspaces + Turborepo |
| Future DB | PostgreSQL / Supabase |
| Future ML | YOLO, OpenCV, PyTorch, librosa |

## Project Structure

```
scorestudio/
├── apps/
│   ├── web/                  — Next.js frontend
│   └── api/                  — FastAPI backend
├── packages/
│   ├── shared/               — shared TypeScript types + Zod schemas
│   ├── score-core/           — score parsing and renderer abstractions
│   └── ui/                   — shared UI components (future)
├── ml/
│   ├── yolo/                 — YOLO vision module (placeholder)
│   ├── audio/                — audio analysis (placeholder)
│   └── notebooks/            — Jupyter experiments
├── docs/                     — architecture and design docs
└── assets/                   — diagrams and screenshots
```

## Development

### Prerequisites

- Node.js ≥ 20
- pnpm ≥ 9
- Python ≥ 3.11 (for the API)

### Install

```bash
pnpm install
```

### Run the web app

```bash
pnpm --filter web dev
# or
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Run the API

```bash
cd apps/api
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
uvicorn src.main:app --reload --port 8000
```

API docs available at [http://localhost:8000/docs](http://localhost:8000/docs).

## Using the App

1. Click **Load Demo Score** in the toolbar to render a Bach Minuet in G
2. Click any measure on the score — it will highlight in blue
3. Add an annotation in the right panel (choose a type, write your note, click Save)
4. Click other measures to switch between them
5. Annotations are saved automatically to your browser's localStorage

You can also click **Upload Score** to load your own `.mei` or `.musicxml` file.

## Documentation

| Doc | Description |
|-----|-------------|
| [`docs/architecture.md`](docs/architecture.md) | Monorepo layout, app roles, design decisions |
| [`docs/rendering-pipeline.md`](docs/rendering-pipeline.md) | How scores are rendered and made interactive |
| [`docs/annotation-model.md`](docs/annotation-model.md) | Annotation data model and storage |
| [`docs/ml-roadmap.md`](docs/ml-roadmap.md) | Future ML/vision plans |
| [`docs/renderer-comparison.md`](docs/renderer-comparison.md) | Verovio vs alphaTab vs OSMD |

## Roadmap

- [x] Set up monorepo (pnpm + Turborepo)
- [x] Render demo score with Verovio
- [x] Extract measure elements from SVG
- [x] Click and highlight measures
- [x] Add annotation panel
- [x] Save annotations locally
- [x] Backend annotation routes (FastAPI)
- [ ] Add score upload API (persist to database)
- [ ] Add playback controls (MIDI / audio sync)
- [ ] Explore alphaTab for Guitar Pro / tab workflows
- [ ] Explore ML/video pipeline (YOLO, audio transcription)
- [ ] Authentication + multi-user annotations

## License

MIT
