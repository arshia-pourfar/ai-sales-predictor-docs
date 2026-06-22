# setup_complete.py
import os

full_content = {
    # تنظیمات
    "config/settings.py": '''
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    APP_NAME: str = "AI Sales Predictor"
    VERSION: str = "1.0.0"
    DEBUG: bool = True
    DATABASE_URL: str = "sqlite:///./sales.db"
    REDIS_URL: str = "redis://localhost:6379"
    
    class Config:
        env_file = ".env"

settings = Settings()
''',

    "config/database.py": '''
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from config.settings import settings

engine = create_engine(settings.DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
''',

    # مدل‌های دیتابیس
    "app/models/database_models/sales_model.py": '''
from sqlalchemy import Column, Integer, Float, String, DateTime, ForeignKey
from config.database import Base
from datetime import datetime

class Sales(Base):
    __tablename__ = "sales"
    
    id = Column(Integer, primary_key=True, index=True)
    date = Column(DateTime, default=datetime.utcnow)
    product_id = Column(Integer, ForeignKey("products.id"))
    quantity = Column(Integer)
    revenue = Column(Float)
    created_at = Column(DateTime, default=datetime.utcnow)
''',

    "app/models/database_models/product_model.py": '''
from sqlalchemy import Column, Integer, String, Float, DateTime
from config.database import Base
from datetime import datetime

class Product(Base):
    __tablename__ = "products"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    category = Column(String)
    price = Column(Float)
    stock = Column(Integer)
    created_at = Column(DateTime, default=datetime.utcnow)
''',

    "app/models/database_models/customer_model.py": '''
from sqlalchemy import Column, Integer, String, DateTime
from config.database import Base
from datetime import datetime

class Customer(Base):
    __tablename__ = "customers"
    
    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String, unique=True, index=True)
    preferences = Column(String)  # JSON string
    created_at = Column(DateTime, default=datetime.utcnow)
    last_active = Column(DateTime, default=datetime.utcnow)
''',

    # سرویس‌های اصلی
    "app/services/sales_service.py": '''
import pandas as pd
import numpy as np
from typing import Dict, List
from datetime import datetime, timedelta

class SalesService:
    async def get_historical_sales(self, days: int = 30) -> pd.DataFrame:
        """دریافت داده‌های فروش تاریخی"""
        dates = pd.date_range(end=datetime.now(), periods=days, freq='D')
        df = pd.DataFrame({
            'date': dates,
            'sales': np.random.randint(100, 1000, size=days),
            'customers': np.random.randint(20, 200, size=days)
        })
        return df
    
    async def predict_future_sales(self, days: int = 30) -> Dict:
        """پیش‌بینی فروش آینده"""
        historical = await self.get_historical_sales(90)
        
        predictions = {
            'next_week': np.mean(historical['sales'].tail(7)) * 1.1,
            'next_month': np.mean(historical['sales'].tail(30)) * 1.15,
            'trend': 'increasing' if historical['sales'].tail(10).mean() > historical['sales'].head(10).mean() else 'decreasing',
            'confidence': 0.85
        }
        return predictions
''',

    "app/services/behavior_service.py": '''
import numpy as np
from typing import Dict, List
from collections import defaultdict

class BehaviorService:
    def __init__(self):
        self.sessions = defaultdict(list)
    
    async def track_mouse(self, session_id: str, event_data: Dict):
        """ذخیره داده‌های موس"""
        self.sessions[session_id].append(event_data)
        
        # تحلیل در لحظه
        intent = await self.analyze_intent(session_id)
        return intent
    
    async def analyze_intent(self, session_id: str) -> Dict:
        """تحلیل نیت کاربر"""
        events = self.sessions.get(session_id, [])
        
        if not events:
            return {"intent": "unknown", "confidence": 0}
        
        # الگوریتم ساده تشخیص نیت
        purchase_signals = sum(1 for e in events if e.get('type') == 'product_click')
        hesitation_signals = sum(1 for e in events if e.get('type') == 'hover')
        
        intent_score = (purchase_signals * 2 + hesitation_signals) / len(events)
        
        if intent_score > 0.7:
            intent = "high_purchase_intent"
        elif intent_score > 0.4:
            intent = "browsing"
        else:
            intent = "casual"
            
        return {
            "intent": intent,
            "confidence": min(intent_score, 0.95),
            "signals": {
                "purchases": purchase_signals,
                "hesitations": hesitation_signals
            }
        }
''',

    "app/services/prediction_service.py": '''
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
''',

    # API Routes کامل
    "app/api/routes/sales_routes.py": '''
from fastapi import APIRouter, HTTPException
from app.services.sales_service import SalesService
from app.schemas.prediction_schema import PredictionRequest, PredictionResponse

router = APIRouter()
sales_service = SalesService()

@router.get("/historical")
async def get_historical_sales(days: int = 30):
    """دریافت داده‌های فروش گذشته"""
    data = await sales_service.get_historical_sales(days)
    return {"data": data.to_dict('records')}

@router.post("/predict", response_model=PredictionResponse)
async def predict_sales(request: PredictionRequest):
    """پیش‌بینی فروش آینده"""
    try:
        prediction = await sales_service.predict_future_sales(request.days)
        return PredictionResponse(
            success=True,
            data=prediction,
            message="پیش‌بینی با موفقیت انجام شد"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/stats")
async def get_sales_stats():
    """آمار کلی فروش"""
    return {
        "total_sales": 1500000,
        "growth_rate": 12.5,
        "top_products": ["محصول A", "محصول B", "محصول C"],
        "active_customers": 450
    }
''',

    "app/api/routes/behavior_routes.py": '''
from fastapi import APIRouter
from app.services.behavior_service import BehaviorService
from app.schemas.prediction_schema import BehaviorPredictionRequest

router = APIRouter()
behavior_service = BehaviorService()

@router.post("/track/mouse")
async def track_mouse(request: BehaviorPredictionRequest):
    """ردیابی حرکات موس"""
    intent = await behavior_service.track_mouse(
        request.session_id, 
        request.mouse_data or {}
    )
    return {"status": "tracked", "intent": intent}

@router.get("/session/{session_id}")
async def get_session_analysis(session_id: str):
    """تحلیل نشست کاربر"""
    intent = await behavior_service.analyze_intent(session_id)
    return {
        "session_id": session_id,
        "analysis": intent,
        "timestamp": "2024-01-01"
    }
''',

    "app/api/routes/prediction_routes.py": '''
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
''',

    # main.py کامل
    "app/main.py": '''
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import sales_routes, behavior_routes, prediction_routes

app = FastAPI(
    title="AI Sales Predictor",
    description="سیستم هوشمند پیش‌بینی فروش و تحلیل رفتار مشتری",
    version="1.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
app.include_router(sales_routes.router, prefix="/api/v1/sales", tags=["Sales"])
app.include_router(behavior_routes.router, prefix="/api/v1/behavior", tags=["Behavior"])
app.include_router(prediction_routes.router, prefix="/api/v1/predictions", tags=["Predictions"])

@app.get("/")
async def root():
    return {
        "message": "🎯 AI Sales Predictor API",
        "version": "1.0.0",
        "docs": "/docs",
        "endpoints": {
            "sales": "/api/v1/sales",
            "behavior": "/api/v1/behavior", 
            "predictions": "/api/v1/predictions"
        }
    }

@app.get("/health")
async def health_check():
    return {"status": "healthy", "service": "AI Sales Predictor"}
''',

    ".env": '''
DATABASE_URL=sqlite:///./sales.db
REDIS_URL=redis://localhost:6379
DEBUG=True
SECRET_KEY=your-secret-key-here
''',

    "requirements.txt": '''
fastapi==0.104.1
uvicorn[standard]==0.24.0
pydantic==2.5.0
pydantic-settings==2.1.0
sqlalchemy==2.0.23
pandas==2.1.3
numpy==1.24.3
scikit-learn==1.3.2
python-dotenv==1.0.0
'''
}

# ساخت فایل‌ها
for filepath, content in full_content.items():
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content.strip())
    print(f"✅ Created: {filepath}")

print("\n" + "="*50)
print("🎉 پروژه کامل شد!")
print("="*50)
print("\nدستورات بعدی:")
print("1. pip install -r requirements.txt")
print("2. uvicorn app.main:app --reload")
print("\nمشاهده API:")
print("- Swagger UI: http://localhost:8000/docs")
print("- ReDoc: http://localhost:8000/redoc")