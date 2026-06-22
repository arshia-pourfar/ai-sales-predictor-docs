from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    APP_NAME: str = "AI Sales Predictor"
    VERSION: str = "1.0.0"
    DEBUG: bool = True
    DATABASE_URL: str = "sqlite:///./sales.db"
    REDIS_URL: str = "redis://localhost:6379"
    
    class Config:
        env_file = ".env"

settings = Settings()