from fastapi import APIRouter, HTTPException
from app.services.sales_service import SalesService

router = APIRouter()
sales_service = SalesService()

@router.get("/test")
async def test():
    return {"message": "Sales API working"}

@router.get("/predict")
async def predict_future_sales(days: int = 7):
    prediction = await sales_service.predict_future_sales(days)
    return {"status": "success", "prediction": prediction}

@router.get("/top-products")
async def get_top_products():
    products = await sales_service.get_top_products()
    return {"status": "success", "top_products": products}

@router.get("/historical")
async def get_historical(days: int = 30):
    data = await sales_service.get_historical_sales(days)
    return {"status": "success", "data": data}