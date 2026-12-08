from fastapi import APIRouter, HTTPException, status

from app.core.database import ping_db, sql_state
from app.core.redis import redis_store

router = APIRouter(tags=["health"])


@router.get("/health")
async def health():
    return {"status": "ok", "service": "sampoorna-vaidyasala-api"}


@router.get("/ready")
async def ready():
    db_ok = await ping_db()
    redis_ok = await redis_store.ping()
    if not db_ok or not redis_ok:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "NOT_READY", "message": "Database or cache unavailable."},
        )
    return {"status": "ready", "database": db_ok, "dialect": sql_state.dialect, "redis": redis_ok}
