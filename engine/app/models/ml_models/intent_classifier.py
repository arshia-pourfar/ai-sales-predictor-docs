# app/models/ml_models/intent_classifier.py
import numpy as np
import joblib
import os

class IntentClassifier:
    def __init__(self):
        model_path = 'data/models/random_forest.pkl'
        scaler_path = 'data/models/scaler.pkl'
        
        if os.path.exists(model_path) and os.path.exists(scaler_path):
            self.model = joblib.load(model_path)
            self.scaler = joblib.load(scaler_path)
            self.loaded = True
        else:
            self.model = None
            self.scaler = None
            self.loaded = False
            print("⚠️ No trained model found. Train it first!")
    
    def predict(self, features: dict) -> dict:
        if not self.loaded:
            return self._rule_based_predict(features)
        
        # Feature order must match training
        feature_names = [
            'total_clicks', 'unique_click_targets', 'price_related_clicks',
            'review_related_clicks', 'avg_mouse_speed', 'mouse_hesitation_ratio',
            'max_scroll_depth', 'total_hover_count', 'avg_hover_duration',
            'duration_seconds', 'clicks_per_minute'
        ]
        
        X = np.array([[features.get(name, 0) for name in feature_names]])
        X_scaled = self.scaler.transform(X)
        
        proba = self.model.predict_proba(X_scaled)[0]
        purchase_prob = proba[1] if len(proba) > 1 else proba[0]
        
        if purchase_prob > 0.7:
            stage = "ready_to_buy"
        elif purchase_prob > 0.4:
            stage = "evaluating"
        else:
            stage = "browsing"
        
        if features.get('price_related_clicks', 0) > 2:
            budget = "premium"
        elif features.get('total_clicks', 0) > 5:
            budget = "mid_range"
        else:
            budget = "budget"
        
        return {
            "purchase_probability": round(float(purchase_prob), 2),
            "decision_stage": stage,
            "estimated_budget": budget,
            "mouse_pattern": "hesitant_buyer" if features.get('mouse_hesitation_ratio', 0) > 0.3 else "normal",
            "features_used": feature_names
        }
    
    def _rule_based_predict(self, features: dict) -> dict:
        """Fallback if no model"""
        score = (
            min(features.get('total_clicks', 0) / 20, 1) * 0.3 +
            min(features.get('mouse_hesitation_ratio', 0), 1) * 0.2 +
            min(features.get('total_hover_count', 0) / 5, 1) * 0.25 +
            min(features.get('max_scroll_depth', 0) / 100, 1) * 0.15 +
            min(features.get('price_related_clicks', 0) / 3, 1) * 0.1
        )
        
        prob = min(score, 0.95)
        
        return {
            "purchase_probability": round(prob, 2),
            "decision_stage": "ready_to_buy" if prob > 0.7 else "evaluating" if prob > 0.4 else "browsing",
            "estimated_budget": "mid_range",
            "mouse_pattern": "normal",
            "features_used": ["rule-based fallback"]
        }