from pydantic import BaseModel, Field
from typing import Literal
from datetime import datetime


AnnotationType = Literal["note", "technique", "theory", "performance", "question"]


class AnnotationCreate(BaseModel):
    measure_id: str
    text: str
    type: AnnotationType = "note"


class AnnotationUpdate(BaseModel):
    text: str | None = None
    type: AnnotationType | None = None


class Annotation(BaseModel):
    id: str
    score_id: str
    measure_id: str
    text: str
    type: AnnotationType
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
