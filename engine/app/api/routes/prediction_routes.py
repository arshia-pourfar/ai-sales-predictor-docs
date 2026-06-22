from fastapi import APIRouter, HTTPException
from app.services.prediction_service import PredictionService
from app.schemas.prediction_schema import PredictionRequest, BehaviorPredictionRequest

router = APIRouter()
prediction_service = PredictionService()

@router.post("/sales")
async def predict_future_sales(request: PredictionRequest):
    """API پیش‌بینی فروش"""
    try:
        prediction = await prediction_service.predict_sales(
            days=request.days,
            include_seasonality=request.include_seasonality
        )
        return {"status": "success", "prediction": prediction}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/customer-intent")
async def predict_intent(request: BehaviorPredictionRequest):
    """API پیش‌بینی نیت مشتری"""
    intent = await prediction_service.predict_intent(
        session_id=request.session_id,
        mouse_data=request.mouse_data,
        search_data=request.search_data
    )
    return {"status": "success", "intent": intent}