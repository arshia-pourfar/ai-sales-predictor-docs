import pandas as pd
import numpy as np
from typing import Dict, List
from datetime import datetime, timedelta

class SalesService:
    def __init__(self):
        self.sales_data = self.generate_sample_data()
    
    def generate_sample_data(self) -> pd.DataFrame:
        """تولید داده‌های نمونه برای تست"""
        dates = pd.date_range(
            start='2024-01-01', 
            end=datetime.now(), 
            freq='D'
        )
        
        np.random.seed(42)
        df = pd.DataFrame({
            'date': dates,
            'sales': np.random.normal(5000, 1000, len(dates)).cumsum() / 10,
            'customers': np.random.randint(20, 200, len(dates)),
            'average_basket': np.random.normal(150, 30, len(dates))
        })
        
        # اضافه کردن ترند فصلی
        df['sales'] += df['date'].dt.month.apply(lambda x: 500 * np.sin(x * np.pi / 6))
        df['sales'] = df['sales'].clip(lower=0)
        
        return df
    
    async def get_historical_sales(self, days: int = 30) -> Dict:
        """دریافت داده‌های فروش تاریخی"""
        recent_data = self.sales_data.tail(days)
        
        return {
            "data": recent_data.to_dict('records'),
            "summary": {
                "total_sales": float(recent_data['sales'].sum()),
                "average_daily_sales": float(recent_data['sales'].mean()),
                "total_customers": int(recent_data['customers'].sum()),
                "average_basket": float(recent_data['average_basket'].mean()),
                "growth_rate": float(
                    (recent_data['sales'].iloc[-1] / recent_data['sales'].iloc[0] - 1) * 100
                )
            }
        }
    
    async def predict_future_sales(self, days: int = 30) -> Dict:
        """پیش‌بینی فروش آینده با روش ساده"""
        historical = self.sales_data['sales'].tail(90).values
        last_value = historical[-1]
        
        # محاسبه میانگین متحرک
        ma_7 = np.mean(historical[-7:])
        ma_30 = np.mean(historical[-30:])
        
        # محاسبه ترند
        trend = (ma_7 - ma_30) / ma_30
        
        # تولید پیش‌بینی
        predictions = []
        for i in range(days):
            seasonal = 1 + 0.1 * np.sin(2 * np.pi * i / 7)  # هفتگی
            predicted = last_value * (1 + trend) ** (i/30) * seasonal
            predictions.append(predicted)
        
        forecast_dates = [
            (datetime.now() + timedelta(days=i)).strftime('%Y-%m-%d')
            for i in range(1, days + 1)
        ]
        
        return {
            "forecast": [
                {"date": date, "predicted_sales": float(sales)}
                for date, sales in zip(forecast_dates, predictions)
            ],
            "summary": {
                "total_predicted_sales": float(np.sum(predictions)),
                "average_daily_prediction": float(np.mean(predictions)),
                "trend": "افزایشی 📈" if trend > 0 else "کاهشی 📉",
                "confidence": "بالا ✨" if abs(trend) < 0.2 else "متوسط 📊"
            }
        }
    
    async def get_top_products(self, limit: int = 5) -> List[Dict]:
        """محصولات پرفروش"""
        products = [
            {"name": "هدفون بی‌سیم", "sales": 245, "revenue": 73500000},
            {"name": "کیف لپ‌تاپ", "sales": 189, "revenue": 47250000},
            {"name": "ماوس گیمینگ", "sales": 312, "revenue": 46800000},
            {"name": "کیبورد مکانیکال", "sales": 178, "revenue": 53400000},
            {"name": "مانیتور 24 اینچ", "sales": 98, "revenue": 98000000},
        ]
        return sorted(products, key=lambda x: x['revenue'], reverse=True)[:limit]