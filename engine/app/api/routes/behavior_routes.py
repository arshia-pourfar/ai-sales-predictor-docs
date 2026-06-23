from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Optional
import numpy as np

router = APIRouter()

# ===== Try to load ML model =====
try:
    from app.models.ml_models.intent_classifier import IntentClassifier
    ml_classifier = IntentClassifier()
    print("✅ ML Model loaded successfully")
except Exception as e:
    ml_classifier = None
    print(f"⚠️ ML Model not available: {e}")

class FeatureVector(BaseModel):
    total_clicks: int = 0
    unique_click_targets: int = 0
    price_related_clicks: int = 0
    review_related_clicks: int = 0
    avg_mouse_speed: float = 0.0
    max_mouse_speed: float = 0.0
    mouse_hesitation_ratio: float = 0.0
    max_scroll_depth: float = 0.0
    scroll_count: int = 0
    total_hover_count: int = 0
    avg_hover_duration: float = 0.0
    max_hover_duration: float = 0.0
    duration_seconds: int = 0
    clicks_per_minute: float = 0.0
    is_mobile: bool = False
    device_type: str = "desktop"

class RawBehaviorData(BaseModel):
    api_key: Optional[str] = ""
    session_id: str
    page_url: Optional[str] = ""
    device: Optional[dict] = {}
    duration_seconds: Optional[int] = 0
    total_clicks: Optional[int] = 0
    total_hovers: Optional[int] = 0
    max_scroll_depth: Optional[float] = 0.0
    clicks: Optional[List[dict]] = []
    mouse_path_sample: Optional[List[dict]] = []
    hover_samples: Optional[List[dict]] = []
    features: Optional[FeatureVector] = None

@router.get("/test")
async def test():
    return {
        "message": "Behavior routes OK",
        "ml_model_loaded": ml_classifier is not None
    }

@router.post("/collect")
async def collect_behavior(data: RawBehaviorData):
    features = data.features
    
    if features and ml_classifier:
        # ===== ⭐ ML REAL =====
        result = ml_classifier.predict(features.dict())
        purchase_probability = result["purchase_probability"]
        stage = result["decision_stage"]
        budget = result["estimated_budget"]
        action = "show_discount" if stage == "ready_to_buy" else "show_comparison" if stage == "evaluating" else "show_popular"
        mouse_pattern = result.get("mouse_pattern", "normal")
        
        print(f"🤖 ML Model: {stage} ({purchase_probability:.0%}) | budget={budget} | mouse={mouse_pattern}")
        print(f"📊 Features used: {result.get('features_used', [])}")
        
    elif features:
        # ===== Fallback: Rule-based =====
        score = 0.0
        score += min(features.total_clicks / 20, 1) * 0.30
        score += min(features.unique_click_targets / 5, 1) * 0.15
        score += min(features.price_related_clicks / 3, 1) * 0.20
        score += min(features.review_related_clicks / 2, 1) * 0.10
        score += min(features.total_hover_count / 5, 1) * 0.15
        score += features.mouse_hesitation_ratio * 0.10
        
        purchase_probability = min(score, 0.95)
        
        if purchase_probability > 0.7:
            stage = "ready_to_buy"
            action = "show_discount"
        elif purchase_probability > 0.4:
            stage = "evaluating"
            action = "show_comparison"
        else:
            stage = "browsing"
            action = "show_popular"
        
        if features.price_related_clicks > 2 and features.avg_hover_duration > 2000:
            budget = "premium"
        elif features.total_clicks > 5:
            budget = "mid_range"
        else:
            budget = "budget"
        
        if features.mouse_hesitation_ratio > 0.3:
            mouse_pattern = "hesitant_buyer"
        elif features.avg_mouse_speed > 1.0:
            mouse_pattern = "fast_browser"
        else:
            mouse_pattern = "normal"
        
        print(f"📏 Rule-based: {stage} ({purchase_probability:.0%}) | budget={budget}")
        
    else:
        prob = min((data.total_clicks or 0) / 20 + (data.total_hovers or 0) / 10, 0.95)
        purchase_probability = prob
        stage = "ready_to_buy" if prob > 0.7 else "evaluating" if prob > 0.4 else "browsing"
        budget = "mid_range"
        mouse_pattern = "unknown"
        action = "show_popular"
    
    return {
        "status": "success",
        "analysis": {
            "session_id": data.session_id,
            "model_used": "ml" if (features and ml_classifier) else "rule-based",
            "behavior": {
                "mouse_pattern": mouse_pattern,
                "engagement_level": round(purchase_probability, 2),
                "attention_span": f"{data.duration_seconds}s",
                "device_type": features.device_type if features else "unknown"
            },
            "intent": {
                "purchase_probability": round(purchase_probability, 2),
                "decision_stage": stage,
                "estimated_budget": budget,
                "recommended_action": action,
                "ready_to_buy": purchase_probability > 0.7
            },
            "features_used": features.dict() if features else {},
            "recommendations": [
                {"name": "محصول ویژه", "reason": f"مناسب بودجه {budget}", "discount": "۱۵٪"},
                {"name": "محصول مکمل", "reason": "بر اساس علایق شما", "discount": "۱۰٪"}
            ]
        }
    }