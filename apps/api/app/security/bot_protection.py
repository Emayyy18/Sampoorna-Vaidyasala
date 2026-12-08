from __future__ import annotations

import httpx
from fastapi import HTTPException, status

from app.core.config import get_settings


async def verify_bot_protection(
    honeypot: str | None = None,
    captcha_token: str | None = None,
    remote_ip: str | None = None,
) -> None:
    """Enforce honeypot check and optional Cloudflare Turnstile / hCaptcha verification."""
    if honeypot and honeypot.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "BOT_DETECTED", "message": "Unable to process submission."},
        )

    settings = get_settings()
    if settings.captcha_provider == "none":
        return

    if not captcha_token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "CAPTCHA_REQUIRED", "message": "Please complete the verification challenge."},
        )

    verify_url = (
        "https://challenges.cloudflare.com/turnstile/v0/siteverify"
        if settings.captcha_provider == "turnstile"
        else "https://hcaptcha.com/siteverify"
    )
    async with httpx.AsyncClient(timeout=5.0) as client:
        resp = await client.post(
            verify_url,
            data={
                "secret": settings.captcha_secret_key,
                "response": captcha_token,
                "remoteip": remote_ip or "",
            },
        )
        data = resp.json()
        if not data.get("success"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "CAPTCHA_FAILED", "message": "Verification failed. Please retry."},
            )
