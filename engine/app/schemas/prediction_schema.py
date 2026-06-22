from pydantic import BaseModel
from typing import Optional, List, Dict

class PredictionRequest(BaseModel):
    days: int = 30
    include_seasonality: bool = True

class BehaviorPredictionRequest(BaseModel):
    session_id: str
    mouse_data: Optional[Dict] = None
    search_data: Optional[Dict] = None

class PredictionResponse(BaseModel):
    success: bool
    data: Dict
    message: str
