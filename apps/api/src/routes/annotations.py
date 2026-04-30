from fastapi import APIRouter, HTTPException
from ..schemas.annotation import Annotation, AnnotationCreate, AnnotationUpdate
from ..services import annotation_service, score_service

router = APIRouter()


def _require_score(score_id: str) -> None:
    if not score_service.get_score(score_id):
        raise HTTPException(status_code=404, detail=f"Score '{score_id}' not found")


@router.get("/{score_id}/annotations", response_model=list[Annotation])
async def get_annotations(score_id: str) -> list[Annotation]:
    _require_score(score_id)
    return annotation_service.get_annotations_for_score(score_id)


@router.post("/{score_id}/annotations", response_model=Annotation, status_code=201)
async def create_annotation(score_id: str, data: AnnotationCreate) -> Annotation:
    _require_score(score_id)
    return annotation_service.create_annotation(score_id, data)


@router.patch(
    "/{score_id}/annotations/{annotation_id}", response_model=Annotation
)
async def update_annotation(
    score_id: str, annotation_id: str, data: AnnotationUpdate
) -> Annotation:
    _require_score(score_id)
    updated = annotation_service.update_annotation(score_id, annotation_id, data)
    if not updated:
        raise HTTPException(
            status_code=404,
            detail=f"Annotation '{annotation_id}' not found",
        )
    return updated


@router.delete("/{score_id}/annotations/{annotation_id}", status_code=204)
async def delete_annotation(score_id: str, annotation_id: str) -> None:
    _require_score(score_id)
    deleted = annotation_service.delete_annotation(score_id, annotation_id)
    if not deleted:
        raise HTTPException(
            status_code=404,
            detail=f"Annotation '{annotation_id}' not found",
        )
