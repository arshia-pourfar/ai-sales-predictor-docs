# scripts/train_model.py
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import classification_report, accuracy_score
import joblib
import os

def train():
    print("🧠 Training ML Model...")
    
    # ===== ۱. لود داده =====
    if os.path.exists('training_data.csv'):
        df = pd.read_csv('training_data.csv')
        print(f"✅ Loaded {len(df)} samples")
    else:
        # داده نمونه (fake)
        print("⚠️ No data found. Generating sample data...")
        np.random.seed(42)
        n = 500
        
        df = pd.DataFrame({
            'total_clicks': np.random.randint(1, 30, n),
            'unique_click_targets': np.random.randint(1, 10, n),
            'price_related_clicks': np.random.randint(0, 5, n),
            'review_related_clicks': np.random.randint(0, 3, n),
            'avg_mouse_speed': np.random.uniform(0.1, 2.0, n),
            'mouse_hesitation_ratio': np.random.uniform(0, 1, n),
            'max_scroll_depth': np.random.uniform(0, 100, n),
            'total_hover_count': np.random.randint(0, 10, n),
            'avg_hover_duration': np.random.uniform(0, 3000, n),
            'duration_seconds': np.random.randint(5, 600, n),
            'clicks_per_minute': np.random.uniform(0, 10, n),
        })
        
        # Label: 1 if high engagement, 0 if low
        df['purchased'] = (
            (df['total_clicks'] > 10) & 
            (df['mouse_hesitation_ratio'] > 0.3) & 
            (df['total_hover_count'] > 3)
        ).astype(int)
    
    # ===== ۲. آماده‌سازی =====
    feature_cols = [
        'total_clicks', 'unique_click_targets', 'price_related_clicks',
        'review_related_clicks', 'avg_mouse_speed', 'mouse_hesitation_ratio',
        'max_scroll_depth', 'total_hover_count', 'avg_hover_duration',
        'duration_seconds', 'clicks_per_minute'
    ]
    
    X = df[feature_cols].values
    y = df['purchased'].values
    
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    # ===== ۳. Train =====
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)
    
    model = RandomForestClassifier(
        n_estimators=100,
        max_depth=10,
        min_samples_split=5,
        random_state=42
    )
    model.fit(X_train_scaled, y_train)
    
    # ===== ۴. Evaluate =====
    y_pred = model.predict(X_test_scaled)
    accuracy = accuracy_score(y_test, y_pred)
    
    print(f"\n📊 Results:")
    print(f"   Accuracy: {accuracy:.2%}")
    print(f"\n{classification_report(y_test, y_pred)}")
    
    # ===== ۵. Save =====
    os.makedirs('data/models', exist_ok=True)
    joblib.dump(model, 'data/models/random_forest.pkl')
    joblib.dump(scaler, 'data/models/scaler.pkl')
    
    print(f"✅ Model saved to data/models/")
    print(f"   - random_forest.pkl")
    print(f"   - scaler.pkl")
    
    # Feature importance
    importance = pd.DataFrame({
        'feature': feature_cols,
        'importance': model.feature_importances_
    }).sort_values('importance', ascending=False)
    
    print(f"\n📈 Feature Importance:")
    for _, row in importance.head(5).iterrows():
        print(f"   {row['feature']}: {row['importance']:.3f}")

if __name__ == "__main__":
    train()