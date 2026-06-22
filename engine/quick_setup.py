# quick_setup.py
import os

# فایل‌های ضروری که باید ساخته بشن
files = {
    ".env": "DATABASE_URL=sqlite:///./sales.db\nREDIS_URL=redis://localhost:6379\nDEBUG=True",
    
    "requirements.txt": "fastapi==0.104.1\nuvicorn[standard]==0.24.0\npydantic==2.5.0\npydantic-settings==2.1.0\nsqlalchemy==2.0.23\npandas==2.1.3\nnumpy==1.24.3\nscikit-learn==1.3.2\npython-dotenv==1.0.0\nprophet==1.1.5\nxgboost==2.0.2\nlightgbm==4.1.0",
    
    "config/__init__.py": "",
    "app/__init__.py": "",
    "app/models/__init__.py": "",
    "app/models/database_models/__init__.py": "",
    "app/models/ml_models/__init__.py": "",
    "app/services/__init__.py": "",
    "app/core/__init__.py": "",
    "app/utils/__init__.py": "",
}

for filepath, content in files.items():
    # بررسی کن آیا پوشه نیاز داره
    folder = os.path.dirname(filepath)
    if folder:  # اگر پوشه داره
        os.makedirs(folder, exist_ok=True)
    
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)
    print(f"✅ {filepath}")

print("\n✅ همه فایل‌ها ساخته شدن!")
print("\nحالا دستور زیر رو بزن:")
print("uvicorn app.main:app --reload")