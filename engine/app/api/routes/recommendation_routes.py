from fastapi import APIRouter
from pydantic import BaseModel
from app.services.recommendation_service import RecommendationService

router = APIRouter()
recommendation_service = RecommendationService()

class RecommendationRequest(BaseModel):
    user_behavior: dict
    limit: int = 3

@router.get("/test")
async def test():
    return {"message": "Recommendation routes working"}

@router.post("/personalized")
async def get_recommendations(request: RecommendationRequest):
    recommendations = await recommendation_service.get_personalized_recommendations(
        user_behavior=request.user_behavior,
        limit=request.limit
    )
    return {"status": "success", "recommendations": recommendations}