from fastapi import APIRouter, HTTPException
from ..schemas.score import Score, ScoreCreate, ScoreSummary
from ..services import score_service

router = APIRouter()


@router.get("", response_model=list[ScoreSummary])
async def list_scores() -> list[ScoreSummary]:
    return score_service.list_scores()


@router.get("/{score_id}", response_model=Score)
async def get_score(score_id: str) -> Score:
    score = score_service.get_score(score_id)
    if not score:
        raise HTTPException(status_code=404, detail=f"Score '{score_id}' not found")
    return score


@router.post("", response_model=Score, status_code=201)
async def create_score(data: ScoreCreate) -> Score:
    return score_service.create_score(data)
