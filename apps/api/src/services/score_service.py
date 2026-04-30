"""
In-memory score storage for the MVP.
Replace with a database-backed implementation (SQLAlchemy + PostgreSQL) in production.
"""

from datetime import datetime, timezone
from uuid import uuid4
from ..schemas.score import Score, ScoreCreate, ScoreSummary

# In-memory store
_scores: dict[str, Score] = {}

# Seed with the demo score reference
_scores["demo-bach-minuet"] = Score(
    id="demo-bach-minuet",
    title="Minuet in G major",
    composer="Johann Sebastian Bach",
    source_type="mei",
    created_at=datetime.now(timezone.utc),
)


def list_scores() -> list[ScoreSummary]:
    return [
        ScoreSummary(
            id=s.id,
            title=s.title,
            composer=s.composer,
            source_type=s.source_type,
            created_at=s.created_at,
        )
        for s in _scores.values()
    ]


def get_score(score_id: str) -> Score | None:
    return _scores.get(score_id)


def create_score(data: ScoreCreate) -> Score:
    score = Score(
        id=str(uuid4()),
        title=data.title,
        composer=data.composer,
        source_type=data.source_type,
        created_at=datetime.now(timezone.utc),
    )
    _scores[score.id] = score
    return score
