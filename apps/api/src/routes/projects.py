from fastapi import APIRouter

router = APIRouter()


@router.get("")
async def list_projects() -> dict:
    """Projects feature is planned for a future phase."""
    return {"projects": [], "note": "Projects feature coming in a future release."}
