from datetime import datetime, timedelta
from typing import Optional, Dict
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import secrets
import hashlib

# تنظیمات
SECRET_KEY = "your-secret-key-change-in-production"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

class AuthService:
    def __init__(self, db_session):
        self.db = db_session
    
    # ===== Password Hashing =====
    def hash_password(self, password: str) -> str:
        return pwd_context.hash(password)
    
    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        return pwd_context.verify(plain_password, hashed_password)
    
    # ===== JWT Tokens =====
    def create_access_token(self, data: Dict, expires_delta: Optional[timedelta] = None) -> str:
        to_encode = data.copy()
        expire = datetime.utcnow() + (expires_delta or timedelta(minutes=15))
        to_encode.update({"exp": expire})
        return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    
    def decode_token(self, token: str) -> Dict:
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            return payload
        except JWTError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication token"
            )
    
    # ===== API Key Generation =====
    def generate_api_key(self, user_id: int, name: str = "Default") -> str:
        # ساخت کلید یکتا
        raw_key = f"ai_sales_{user_id}_{secrets.token_hex(16)}_{datetime.utcnow().timestamp()}"
        api_key = hashlib.sha256(raw_key.encode()).hexdigest()[:32]
        
        # ذخیره در دیتابیس
        from app.models.database_models.auth_models import ApiKey
        new_key = ApiKey(
            user_id=user_id,
            key=api_key,
            name=name,
            rate_limit=100 if user.tier == "free" else 1000,
            daily_limit=1000 if user.tier == "free" else 10000,
        )
        self.db.add(new_key)
        self.db.commit()
        
        return api_key
    
    # ===== User Registration =====
    async def register_user(self, email: str, username: str, password: str) -> Dict:
        # Check existing
        existing = self.db.query(User).filter(
            (User.email == email) | (User.username == username)
        ).first()
        
        if existing:
            raise HTTPException(
                status_code=400,
                detail="Email or username already exists"
            )
        
        # Create user
        user = User(
            email=email,
            username=username,
            hashed_password=self.hash_password(password),
            role=UserRole.FREE,
            is_active=True,
            is_verified=False
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        
        # Generate API key automatically
        api_key = self.generate_api_key(user.id, "Default")
        
        return {
            "user_id": user.id,
            "email": user.email,
            "username": user.username,
            "api_key": api_key,
            "role": user.role.value,
            "message": "Registration successful! Save your API key."
        }
    
    # ===== API Key Validation (Middleware) =====
    async def validate_api_key(self, api_key: str) -> Dict:
        """اعتبارسنجی کلید API برای هر درخواست"""
        key_record = self.db.query(ApiKey).filter(
            ApiKey.key == api_key,
            ApiKey.is_active == True
        ).first()
        
        if not key_record:
            raise HTTPException(
                status_code=401,
                detail="Invalid or inactive API key"
            )
        
        # Check expiration
        if key_record.expires_at and key_record.expires_at < datetime.utcnow():
            key_record.is_active = False
            self.db.commit()
            raise HTTPException(status_code=401, detail="API key expired")
        
        # Check rate limit (implemnt Redis in production)
        # TODO: Implement rate limiting with Redis
        
        # Update last used
        key_record.last_used = datetime.utcnow()
        self.db.commit()
        
        return {
            "user_id": key_record.user_id,
            "role": key_record.user.role,
            "rate_limit": key_record.rate_limit,
        }
    
    # ===== Dependency for Protected Routes =====
    async def get_current_user(
        self,
        credentials: HTTPAuthorizationCredentials = Depends(security)
    ):
        """برای endpoint های protected"""
        return await self.validate_api_key(credentials.credentials)