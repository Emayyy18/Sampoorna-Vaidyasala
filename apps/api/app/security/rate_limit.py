from __future__ import annotations

from fastapi import HTTPException, Request, status

from app.core.database import db_session
from app.core.logging import logger, request_id_ctx
from app.core.redis import redis_store
from app.models.sql import AuditLog


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


async def enforce_rate_limit(
    request: Request,
    bucket: str,
    subject: str,
    limit: int,
    window_seconds: int,
) -> None:
    key = f"rl:{bucket}:{subject}"
    allowed, retry_after = await redis_store.sliding_window_hit(key, window_seconds, limit)
    if not allowed:
        ip = get_client_ip(request)
        logger.warning("rate_limit_exceeded", bucket=bucket, retry_after=retry_after)
        try:
            async with db_session() as db:
                db.add(
                    AuditLog(
                        actor_role="anonymous",
                        action="RATE_LIMIT_EXCEEDED",
                        resource_type="rate_limit",
                        resource_id=bucket,
                        status="denied",
                        ip_address=ip,
                        user_agent=request.headers.get("user-agent", "")[:200],
                        request_id=request_id_ctx.get("-"),
                        meta_json={"bucket": bucket, "retry_after": retry_after},
                    )
                )
                await db.commit()
        except Exception:
            pass
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "code": "RATE_LIMIT_EXCEEDED",
                "message": "Too many requests. Please wait before trying again.",
                "details": {"retry_after": retry_after},
            },
            headers={"Retry-After": str(retry_after)},
        )
