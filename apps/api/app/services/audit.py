from __future__ import annotations

from typing import Any, Literal

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import db_session
from app.core.logging import request_id_ctx
from app.models.sql import AuditLog
from app.security.rate_limit import get_client_ip


async def write_audit_log(
    action: str,
    resource_type: str,
    resource_id: str | None = None,
    actor_user_id: str | None = None,
    actor_role: str = "anonymous",
    status: Literal["success", "denied", "error"] = "success",
    request: Request | None = None,
    metadata: dict[str, Any] | None = None,
    db: AsyncSession | None = None,
) -> None:
    ip = get_client_ip(request) if request else ""
    ua = request.headers.get("user-agent", "")[:200] if request else ""
    entry = AuditLog(
        actor_user_id=actor_user_id,
        actor_role=actor_role,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        status=status,
        ip_address=ip,
        user_agent=ua,
        request_id=request_id_ctx.get("-"),
        meta_json=metadata or {},
    )
    if db is not None:
        db.add(entry)
        await db.commit()
    else:
        async with db_session() as own_db:
            own_db.add(entry)
            await own_db.commit()
