from fastapi import APIRouter
from pydantic import BaseModel
from app.services.behavior_service import BehaviorService

router = APIRouter()
behavior_service = BehaviorService()

class MouseEventRequest(BaseModel):
    session_id: str
    event_data: dict

@router.get("/test")
async def test():
    return {"message": "Behavior routes working"}

@router.post("/track/mouse")
async def track_mouse(request: MouseEventRequest):
    analysis = await behavior_service.track_mouse(
        request.session_id,
        request.event_data
    )
    return {"status": "tracked", "analysis": analysis}