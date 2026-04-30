# ScoreStudio API

FastAPI backend for the ScoreStudio platform.

## Quick Start

```bash
cd apps/api

# Create and activate a virtual environment
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate

# Install dependencies
pip install -e ".[dev]"

# Start the dev server
uvicorn src.main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`.

Interactive docs: `http://localhost:8000/docs`

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `GET` | `/scores` | List all scores |
| `GET` | `/scores/{id}` | Get a score by ID |
| `POST` | `/scores` | Create a score |
| `GET` | `/scores/{id}/annotations` | List annotations for a score |
| `POST` | `/scores/{id}/annotations` | Create an annotation |
| `PATCH` | `/scores/{id}/annotations/{ann_id}` | Update an annotation |
| `DELETE` | `/scores/{id}/annotations/{ann_id}` | Delete an annotation |

## Storage

Currently uses in-memory storage (resets on restart). A PostgreSQL/Supabase backend with SQLAlchemy is planned for production.
