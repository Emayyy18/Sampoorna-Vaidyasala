from __future__ import annotations

import hmac
from uuid import uuid4

from fastapi import HTTPException, Request, Response, status
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import get_settings
from app.core.logging import request_id_ctx
from app.core.redis import redis_store
from app.security.rate_limit import get_client_ip

MAX_BODY_BYTES = 12 * 1024 * 1024  # 12 MB ceiling


class SecurityContextMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        settings = get_settings()
        req_id = request.headers.get("x-request-id") or f"req_{uuid4().hex[:12]}"
        token = request_id_ctx.set(req_id)
        try:
            content_length = request.headers.get("content-length")
            if content_length and int(content_length) > MAX_BODY_BYTES:
                return Response(
                    content='{"code":"PAYLOAD_TOO_LARGE","message":"Request payload exceeds size limit."}',
                    status_code=413,
                    media_type="application/json",
                )

            # General sliding-window API rate limit
            ip = get_client_ip(request)
            has_auth = bool(request.headers.get("authorization"))
            limit = 240 if has_auth else 100
            allowed, retry_after = await redis_store.sliding_window_hit(
                f"rl:general:{'auth' if has_auth else 'anon'}:{ip}",
                60,
                limit,
            )
            if not allowed:
                return Response(
                    content='{"code":"RATE_LIMIT_EXCEEDED","message":"Too many requests. Please slow down."}',
                    status_code=429,
                    media_type="application/json",
                    headers={"Retry-After": str(retry_after), "X-Request-ID": req_id},
                )

            response: Response = await call_next(request)
            response.headers["X-Request-ID"] = req_id
            response.headers["X-Content-Type-Options"] = "nosniff"
            response.headers["X-Frame-Options"] = "DENY"
            response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
            response.headers["Permissions-Policy"] = "camera=(self), microphone=(self), geolocation=(), payment=()"
            response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
            if settings.environment == "production":
                response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload"
            return response
        finally:
            request_id_ctx.reset(token)


def verify_csrf_for_cookie_route(request: Request) -> None:
    """Validate same-origin or double-submit CSRF token on cookie-authenticated endpoints."""
    settings = get_settings()
    origin = request.headers.get("origin")
    allowed_origins = {o.rstrip("/") for o in settings.cors_origins}
    if settings.clinic_domain:
        allowed_origins.add(settings.clinic_domain.rstrip("/"))
    if origin and origin.rstrip("/") not in allowed_origins:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "CSRF_ORIGIN_MISMATCH", "message": "Invalid request origin."},
        )

    cookie_csrf = request.cookies.get("csrf_token")
    header_csrf = request.headers.get("x-csrf-token")
    if cookie_csrf and (not header_csrf or not hmac.compare_digest(cookie_csrf, header_csrf)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "CSRF_TOKEN_INVALID", "message": "CSRF verification failed."},
        )
