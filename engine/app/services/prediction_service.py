from typing import Dict, List
import numpy as np

class PredictionService:
    async def predict_sales(self, days: int = 30, include_seasonality: bool = True) -> Dict:
        """سرویس پیش‌بینی فروش"""
        base_prediction = np.random.normal(5000, 500, days)
        
        if include_seasonality:
            seasonal_factor = 1 + 0.2 * np.sin(np.linspace(0, 2*np.pi, days))
            prediction = base_prediction * seasonal_factor
        else:
            prediction = base_prediction
            
        return {
            "daily_forecast": prediction.tolist(),
            "total_revenue": float(np.sum(prediction)),
            "average_daily": float(np.mean(prediction)),
            "confidence_interval": {
                "lower": float(np.sum(prediction) * 0.9),
                "upper": float(np.sum(prediction) * 1.1)
            }
        }
    
    async def predict_intent(self, session_id: str, mouse_data: Dict = None, search_data: Dict = None) -> Dict:
        """پیش‌بینی نیت خرید مشتری"""
        signals = []
        
        if mouse_data:
            signals.append(len(mouse_data.get('events', [])) * 0.3)
        
        if search_data:
            signals.append(len(search_data.get('queries', [])) * 0.4)
            
        purchase_probability = min(sum(signals) / 10, 0.95) if signals else 0.3
        
        return {
            "session_id": session_id,
            "purchase_probability": purchase_probability,
            "recommended_action": "show_discount" if purchase_probability > 0.6 else "show_similar_products",
            "potential_value": "high" if purchase_probability > 0.7 else "medium"
        }