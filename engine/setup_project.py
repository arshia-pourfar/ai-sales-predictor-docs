# setup_project.py
import os

files_content = {
    "app/main.py": '''from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="AI Sales Predictor", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    return {"message": "AI Sales Predictor API is running"}

@app.get("/health")
async def health():
    return {"status": "healthy"}
''',

    "app/schemas/prediction_schema.py": '''from pydantic import BaseModel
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
''',

    "app/schemas/__init__.py": "",
    "app/api/__init__.py": "",
    "app/api/dependencies.py": "",
    
    "app/api/routes/__init__.py": "",
    
    "app/api/routes/prediction_routes.py": '''from fastapi import APIRouter

router = APIRouter()

@router.get("/test")
async def test_prediction():
    return {"message": "Prediction routes working"}
''',

    "app/api/routes/sales_routes.py": '''from fastapi import APIRouter

router = APIRouter()

@router.get("/test")
async def test_sales():
    return {"message": "Sales routes working"}
''',

    "app/api/routes/behavior_routes.py": '''from fastapi import APIRouter

router = APIRouter()

@router.get("/test")
async def test_behavior():
    return {"message": "Behavior routes working"}
''',

    "app/api/routes/dashboard_routes.py": '''from fastapi import APIRouter

router = APIRouter()
''',

    "app/api/routes/auth_routes.py": '''from fastapi import APIRouter

router = APIRouter()
''',

    "config/settings.py": '''class Settings:
    APP_NAME = "AI Sales Predictor"
    VERSION = "1.0.0"
    DEBUG = True

settings = Settings()
''',

    "config/__init__.py": "",
}

# ساخت فایل‌ها با محتوا
for filepath, content in files_content.items():
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)
    print(f"✅ Created: {filepath}")

print("\n🎉 All files created successfully!")