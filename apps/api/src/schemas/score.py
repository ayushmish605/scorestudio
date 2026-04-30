from pydantic import BaseModel, Field
from typing import Literal
from datetime import datetime


ScoreSourceType = Literal["mei", "musicxml", "abc", "gp", "unknown"]


class ScoreBase(BaseModel):
    title: str
    composer: str | None = None
    source_type: ScoreSourceType = "unknown"


class ScoreCreate(ScoreBase):
    content: str


class Score(ScoreBase):
    id: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ScoreSummary(BaseModel):
    id: str
    title: str
    composer: str | None = None
    source_type: ScoreSourceType
    created_at: datetime
