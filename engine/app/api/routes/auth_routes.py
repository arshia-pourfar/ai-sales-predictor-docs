from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, EmailStr
from app.services.auth_service import AuthService
from config.database import get_db
from sqlalchemy.orm import Session

router = APIRouter(prefix="/auth", tags=["Authentication"])

class RegisterRequest(BaseModel):
    email: EmailStr
    username: str
    password: str
    full_name: str = None

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class ApiKeyResponse(BaseModel):
    api_key: str
    role: str
    rate_limit: int
    daily_limit: int

# ===== Public Routes =====

@router.post("/register")
async def register(
    request: RegisterRequest,
    db: Session = Depends(get_db)
):
    """
    📝 ثبت نام کاربر جدید
    
    بعد از ثبت نام، API key اتوماتیک ساخته میشه
    """
    auth_service = AuthService(db)
    
    try:
        result = await auth_service.register_user(
            email=request.email,
            username=request.username,
            password=request.password
        )
        return {
            "status": "success",
            "data": result,
            "message": "✅ Registration successful! Your API key is ready."
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/login")
async def login(
    request: LoginRequest,
    db: Session = Depends(get_db)
):
    """
    🔐 ورود کاربر
    
    برمیگردونه: JWT token + API key
    """
    auth_service = AuthService(db)
    
    # Find user
    user = db.query(User).filter(User.email == request.email).first()
    
    if not user or not auth_service.verify_password(request.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Generate access token
    access_token = auth_service.create_access_token(
        data={"sub": user.id, "role": user.role.value}
    )
    
    # Get API key
    api_key = user.api_keys[0] if user.api_keys else auth_service.generate_api_key(user.id)
    
    return {
        "status": "success",
        "access_token": access_token,
        "api_key": api_key.key if not isinstance(api_key, str) else api_key,
        "role": user.role.value,
        "token_type": "bearer"
    }

# ===== Protected Routes (need API key) =====

@router.get("/me")
async def get_profile(
    current_user: Dict = Depends(lambda: auth_service.get_current_user())
):
    """
    👤 پروفایل کاربر
    
    نیاز به Header: Authorization: Bearer YOUR_API_KEY
    """
    return {
        "user_id": current_user["user_id"],
        "role": current_user["role"],
    }

@router.post("/api-key/regenerate")
async def regenerate_api_key(
    current_user: Dict = Depends(lambda: auth_service.get_current_user()),
    db: Session = Depends(get_db)
):
    """
    🔄 ساخت API Key جدید
    
    کلید قبلی غیرفعال میشه
    """
    auth_service = AuthService(db)
    
    # Deactivate old keys
    db.query(ApiKey).filter(
        ApiKey.user_id == current_user["user_id"],
        ApiKey.is_active == True
    ).update({"is_active": False})
    db.commit()
    
    # Generate new key
    new_key = auth_service.generate_api_key(current_user["user_id"])
    
    return {
        "status": "success",
        "api_key": new_key,
        "message": "New API key generated. Old keys deactivated."
    }