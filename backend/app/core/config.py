import os
from pydantic import BaseModel

def _normalize_db_url(url: str) -> str:
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+asyncpg://", 1)
    if url.startswith("postgresql://") and not url.startswith("postgresql+asyncpg://"):
        return url.replace("postgresql://", "postgresql+asyncpg://", 1)
    return url

class Settings(BaseModel):
    PROJECT_NAME: str = "Fairshare"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = os.environ["SECRET_KEY"]
    if not SECRET_KEY.strip():
        raise ValueError("SECRET_KEY must be set")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    DATABASE_URL: str = _normalize_db_url(os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./fairshare.db"))

settings = Settings()
