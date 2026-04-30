from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routes import scores, annotations, projects

app = FastAPI(
    title="ScoreStudio API",
    description="Backend API for the ScoreStudio interactive music score platform.",
    version="0.0.1",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(scores.router, prefix="/scores", tags=["scores"])
app.include_router(annotations.router, prefix="/scores", tags=["annotations"])
app.include_router(projects.router, prefix="/projects", tags=["projects"])


@app.get("/health", tags=["health"])
async def health_check() -> dict[str, str]:
    return {"status": "ok", "version": "0.0.1"}
