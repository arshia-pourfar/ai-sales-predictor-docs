import numpy as np
import pandas as pd
from typing import Dict, List, Tuple
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.preprocessing import StandardScaler
from datetime import datetime, timedelta
import joblib
import os

class ML_SalesPredictor:
    """
    مدل Machine Learning واقعی برای پیش‌بینی فروش
    """
    def __init__(self):
        self.model = None
        self.scaler = StandardScaler()
        self.model_path = "data/models/sales_model.pkl"
        
    def create_features(self, df: pd.DataFrame) -> pd.DataFrame:
        """مهندسی ویژگی‌های پیشرفته"""
        df = df.copy()
        
        # ویژگی‌های زمانی
        df['day_of_week'] = df['date'].dt.dayofweek
        df['month'] = df['date'].dt.month
        df['day'] = df['date'].dt.day
        df['quarter'] = df['date'].dt.quarter
        df['is_weekend'] = df['day_of_week'].isin([5, 6]).astype(int)
        df['is_month_start'] = df['date'].dt.is_month_start.astype(int)
        df['is_month_end'] = df['date'].dt.is_month_end.astype(int)
        
        # لاگ‌های زمانی
        df['sales_lag_1'] = df['sales'].shift(1)
        df['sales_lag_7'] = df['sales'].shift(7)
        df['sales_lag_30'] = df['sales'].shift(30)
        
        # میانگین‌های متحرک
        df['sales_ma_7'] = df['sales'].rolling(window=7).mean()
        df['sales_ma_14'] = df['sales'].rolling(window=14).mean()
        df['sales_ma_30'] = df['sales'].rolling(window=30).mean()
        
        # انحراف معیار متحرک
        df['sales_std_7'] = df['sales'].rolling(window=7).std()
        
        # تغییرات درصدی
        df['sales_pct_change'] = df['sales'].pct_change()
        df['sales_pct_change_7'] = df['sales'].pct_change(periods=7)
        
        return df
    
    def prepare_data(self, data: List[Dict]) -> Tuple[np.ndarray, np.ndarray]:
        """آماده‌سازی داده برای آموزش"""
        df = pd.DataFrame(data)
        df['date'] = pd.to_datetime(df['date'])
        df = self.create_features(df)
        
        # حذف سطرهای با مقدار NaN
        df = df.dropna()
        
        # انتخاب ویژگی‌ها و هدف
        feature_cols = [col for col in df.columns if col not in ['date', 'sales', 'customers']]
        X = df[feature_cols].values
        y = df['sales'].values
        
        return X, y
    
    def train(self, data: List[Dict]):
        """آموزش مدل"""
        X, y = self.prepare_data(data)
        
        # نرمال‌سازی
        X_scaled = self.scaler.fit_transform(X)
        
        # مدل ترکیبی
        self.model = GradientBoostingRegressor(
            n_estimators=200,
            learning_rate=0.05,
            max_depth=5,
            random_state=42
        )
        
        self.model.fit(X_scaled, y)
        
        # ذخیره مدل
        os.makedirs('data/models', exist_ok=True)
        joblib.dump({
            'model': self.model,
            'scaler': self.scaler
        }, self.model_path)
        
        return {
            'status': 'trained',
            'score': self.model.score(X_scaled, y),
            'features_count': X.shape[1]
        }
    
    def predict_future(self, historical_data: List[Dict], days: int = 30) -> Dict:
        """پیش‌بینی آینده"""
        if not self.model:
            # اگر مدل آموزش ندیده، آموزش بده
            self.train(historical_data)
        
        df = pd.DataFrame(historical_data)
        df['date'] = pd.to_datetime(df['date'])
        
        predictions = []
        last_date = df['date'].max()
        
        for i in range(1, days + 1):
            next_date = last_date + timedelta(days=i)
            
            # ایجاد ویژگی‌های روز جدید
            new_row = {
                'date': next_date,
                'day_of_week': next_date.dayofweek,
                'month': next_date.month,
                'day': next_date.day,
                'quarter': next_date.quarter,
                'is_weekend': 1 if next_date.dayofweek in [5, 6] else 0,
                'is_month_start': 1 if next_date.day == 1 else 0,
                'is_month_end': 1 if next_date.day == next_date.days_in_month else 0,
            }
            
            # اضافه کردن لاگ‌ها از داده‌های واقعی
            historical_sales = df['sales'].values
            new_row['sales_lag_1'] = historical_sales[-1]
            new_row['sales_lag_7'] = historical_sales[-7] if len(historical_sales) >= 7 else historical_sales[-1]
            new_row['sales_lag_30'] = historical_sales[-30] if len(historical_sales) >= 30 else historical_sales[-1]
            new_row['sales_ma_7'] = np.mean(historical_sales[-7:])
            new_row['sales_ma_14'] = np.mean(historical_sales[-14:]) if len(historical_sales) >= 14 else np.mean(historical_sales)
            new_row['sales_ma_30'] = np.mean(historical_sales[-30:]) if len(historical_sales) >= 30 else np.mean(historical_sales)
            new_row['sales_std_7'] = np.std(historical_sales[-7:])
            new_row['sales_pct_change'] = (historical_sales[-1] - historical_sales[-2]) / historical_sales[-2] if len(historical_sales) >= 2 else 0
            new_row['sales_pct_change_7'] = (historical_sales[-1] - historical_sales[-8]) / historical_sales[-8] if len(historical_sales) >= 8 else 0
            
            # پیش‌بینی
            feature_cols = [col for col in new_row.keys() if col != 'date']
            X_new = np.array([[new_row[col] for col in feature_cols]])
            X_scaled = self.scaler.transform(X_new)
            
            predicted_sales = float(self.model.predict(X_scaled)[0])
            predicted_sales = max(0, predicted_sales)  # فروش منفی نمی‌شه
            
            predictions.append({
                'date': next_date.strftime('%Y-%m-%d'),
                'predicted_sales': predicted_sales,
                'day_of_week': next_date.strftime('%A'),
                'is_weekend': new_row['is_weekend']
            })
            
            # اضافه کردن پیش‌بینی به داده‌های تاریخی برای پیش‌بینی‌های بعدی
            df = pd.concat([df, pd.DataFrame([{
                'date': next_date,
                'sales': predicted_sales
            }])], ignore_index=True)
        
        return {
            'forecast': predictions,
            'total_predicted': sum(p['predicted_sales'] for p in predictions),
            'average_daily': np.mean([p['predicted_sales'] for p in predictions]),
            'best_day': max(predictions, key=lambda x: x['predicted_sales']),
            'worst_day': min(predictions, key=lambda x: x['predicted_sales'])
        }