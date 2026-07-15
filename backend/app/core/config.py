import os
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=True, extra="ignore")
    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "UPI Fraud Detection & Risk Analytics Platform"
    
    # JWT & Authentication
    SECRET_KEY: str = os.getenv("SECRET_KEY", "7bdf7d3ab6dfbe5154388e6e5a6efdfd31b7fcfdb24dcdfe74e76a6e5b4ef19a")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = "postgres"
    POSTGRES_DB: str = "fraud_db"
    POSTGRES_PORT: str = "5432"
    
    @property
    def DATABASE_URL(self) -> str:
        return f"postgresql://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        
    # CORS
    BACKEND_CORS_ORIGINS: List[str] = ["*"]
    
    # Config loaded via model_config in SettingsConfigDict

settings = Settings()
