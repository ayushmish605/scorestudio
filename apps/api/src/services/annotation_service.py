"""
In-memory annotation storage for the MVP.
Replace with a database-backed implementation in production.
"""

from datetime import datetime, timezone
from uuid import uuid4
from ..schemas.annotation import Annotation, AnnotationCreate, AnnotationUpdate

# In-memory store: score_id -> list of annotations
_annotations: dict[str, list[Annotation]] = {}


def get_annotations_for_score(score_id: str) -> list[Annotation]:
    return _annotations.get(score_id, [])


def get_annotations_for_measure(score_id: str, measure_id: str) -> list[Annotation]:
    return [
        a
        for a in _annotations.get(score_id, [])
        if a.measure_id == measure_id
    ]


def create_annotation(score_id: str, data: AnnotationCreate) -> Annotation:
    now = datetime.now(timezone.utc)
    annotation = Annotation(
        id=str(uuid4()),
        score_id=score_id,
        measure_id=data.measure_id,
        text=data.text,
        type=data.type,
        created_at=now,
        updated_at=now,
    )
    _annotations.setdefault(score_id, []).append(annotation)
    return annotation


def update_annotation(
    score_id: str, annotation_id: str, data: AnnotationUpdate
) -> Annotation | None:
    anns = _annotations.get(score_id, [])
    for i, ann in enumerate(anns):
        if ann.id == annotation_id:
            updated = ann.model_copy(
                update={
                    **({"text": data.text} if data.text is not None else {}),
                    **({"type": data.type} if data.type is not None else {}),
                    "updated_at": datetime.now(timezone.utc),
                }
            )
            anns[i] = updated
            return updated
    return None


def delete_annotation(score_id: str, annotation_id: str) -> bool:
    anns = _annotations.get(score_id, [])
    new_anns = [a for a in anns if a.id != annotation_id]
    if len(new_anns) == len(anns):
        return False
    _annotations[score_id] = new_anns
    return True
