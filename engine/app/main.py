from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_swagger_ui_html, get_redoc_html

app = FastAPI(
    title="AI Sales Predictor",
    description="سیستم هوشمند پیش‌بینی فروش",
    version="1.0.0",
    docs_url=None,  # غیرفعال کردن Swagger پیش‌فرض
    redoc_url=None   # غیرفعال کردن Redoc پیش‌فرض
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load routes
try:
    from app.api.routes.sales_routes import router as sr
    app.include_router(sr, prefix="/api/v1/sales", tags=["Sales"])
    print("✅ Sales routes OK")
except Exception as e:
    print(f"❌ Sales: {e}")

try:
    from app.api.routes.behavior_routes import router as br
    app.include_router(br, prefix="/api/v1/behavior", tags=["Behavior"])
    print("✅ Behavior routes OK")
except Exception as e:
    print(f"❌ Behavior: {e}")

try:
    from app.api.routes.recommendation_routes import router as rr
    app.include_router(rr, prefix="/api/v1/recommendations", tags=["Recommendations"])
    print("✅ Recommendations routes OK")
except Exception as e:
    print(f"❌ Recommendations: {e}")

# Swagger custom با CDN داخلی
@app.get("/docs", include_in_schema=False)
async def custom_swagger():
    return get_swagger_ui_html(
        openapi_url="/openapi.json",
        title="API Docs",
        swagger_js_url="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js",
        swagger_css_url="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css",
    )

# Redoc (معمولاً بهتر لود میشه)
@app.get("/redoc", include_in_schema=False)
async def redoc():
    return get_redoc_html(
        openapi_url="/openapi.json",
        title="API Docs",
        redoc_js_url="https://cdn.jsdelivr.net/npm/redoc@next/bundles/redoc.standalone.js",
    )

# صفحه اصلی ساده با لیست API ها
@app.get("/")
async def root():
    return {
        "message": "🎯 AI Sales Predictor API",
        "version": "1.0.0",
        "docs": "/docs",
        "redoc": "/redoc",
        "endpoints": {
            "test_sales": "/api/v1/sales/test",
            "predict_sales": "/api/v1/sales/predict?days=7",
            "top_products": "/api/v1/sales/top-products",
            "test_behavior": "/api/v1/behavior/test",
            "track_mouse": "/api/v1/behavior/track/mouse",
            "test_recommendations": "/api/v1/recommendations/test",
            "personalized": "/api/v1/recommendations/personalized"
        }
    }

@app.get("/health")
async def health():
    return {"status": "ok"}