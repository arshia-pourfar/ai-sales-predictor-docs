# scripts/train_from_db.py
import psycopg2
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score, classification_report
import joblib
import os

def train():
    print("🧠 Training ML Model from Database...")
    
    # ===== ۱. وصل به دیتابیس =====
    conn = psycopg2.connect(
        host="localhost",
        port=5432,
        database="ai_sales",
        user="admin",
        password=""  # بدون پسورد
    )
    
    # ===== ۲. خواندن FeatureVector + Label =====
    query = """
        SELECT 
            fv."totalClicks",
            fv."uniqueClickTargets",
            fv."priceRelatedClicks",
            fv."reviewRelatedClicks",
            fv."avgMouseSpeed",
            fv."mouseHesitationRatio",
            fv."maxScrollDepth",
            fv."totalHoverCount",
            fv."avgHoverDuration",
            fv."durationSeconds",
            fv."clicksPerMinute",
            fv."isMobile",
            s."purchased" as label
        FROM "FeatureVector" fv
        JOIN "Session" s ON fv."sessionId" = s.id
        WHERE s."purchased" IS NOT NULL
    """
    
    try:
        df = pd.read_sql(query, conn)
        print(f"✅ Loaded {len(df)} samples from database")
    except Exception as e:
        print(f"❌ Error: {e}")
        print("💡 Tip: Run 'npx prisma db push' in gateway first!")
        print("💡 Or use sample data instead.")
        conn.close()
        return
    
    conn.close()
    
    if len(df) < 10:
        print(f"⚠️ Only {len(df)} samples. Need 100+ for good ML. Generating extra sample data...")
        import numpy as np
        np.random.seed(42)
        n_extra = 500
        
        extra = pd.DataFrame({
            'totalClicks': np.random.randint(1, 30, n_extra),
            'uniqueClickTargets': np.random.randint(1, 10, n_extra),
            'priceRelatedClicks': np.random.randint(0, 5, n_extra),
            'reviewRelatedClicks': np.random.randint(0, 3, n_extra),
            'avgMouseSpeed': np.random.uniform(0.1, 2.0, n_extra),
            'mouseHesitationRatio': np.random.uniform(0, 1, n_extra),
            'maxScrollDepth': np.random.uniform(0, 100, n_extra),
            'totalHoverCount': np.random.randint(0, 10, n_extra),
            'avgHoverDuration': np.random.uniform(0, 3000, n_extra),
            'durationSeconds': np.random.randint(5, 600, n_extra),
            'clicksPerMinute': np.random.uniform(0, 10, n_extra),
            'isMobile': np.random.choice([True, False], n_extra),
        })
        extra['label'] = (
            (extra['totalClicks'] > 10) & 
            (extra['mouseHesitationRatio'] > 0.3) & 
            (extra['totalHoverCount'] > 3)
        ).astype(int)
        
        df = pd.concat([df, extra], ignore_index=True)
        print(f"✅ Added {n_extra} extra samples. Total: {len(df)}")
    
    # ===== ۳. آماده‌سازی =====
    feature_cols = [col for col in df.columns if col != 'label']
    X = df[feature_cols].values
    y = df['label'].values
    
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    # ===== ۴. Train =====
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
    
    # ===== ۵. Evaluate =====
    y_pred = model.predict(X_test_scaled)
    accuracy = accuracy_score(y_test, y_pred)
    
    print(f"\n📊 Results:")
    print(f"   Accuracy: {accuracy:.2%}")
    print(f"   Training samples: {len(X_train)}")
    print(f"   Test samples: {len(X_test)}")
    print(f"\n{classification_report(y_test, y_pred)}")
    
    # ===== ۶. Save =====
    os.makedirs('data/models', exist_ok=True)
    joblib.dump(model, 'data/models/random_forest.pkl')
    joblib.dump(scaler, 'data/models/scaler.pkl')
    
    print(f"✅ Model saved!")
    
    # Feature importance
    importance = pd.DataFrame({
        'feature': feature_cols,
        'importance': model.feature_importances_
    }).sort_values('importance', ascending=False)
    
    print(f"\n📈 Top 5 Features:")
    for _, row in importance.head(5).iterrows():
        print(f"   {row['feature']}: {row['importance']:.3f}")

if __name__ == "__main__":
    train()