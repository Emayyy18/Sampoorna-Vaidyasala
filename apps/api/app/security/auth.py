from __future__ import annotations

import secrets
from datetime import UTC, timedelta
from typing import Any
from uuid import uuid4

import jwt
import pyotp
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import HTTPException, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.sql import RefreshToken, User, utc_now
from app.security.crypto import decrypt_text, encrypt_text, hash_token

password_hasher = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=2,
)


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    if not password_hash:
        return False
    try:
        return password_hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False
    except Exception:
        return False


def create_access_token(user: User) -> str:
    settings = get_settings()
    now = utc_now()
    payload = {
        "sub": user.id,
        "role": user.role,
        "typ": "access",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.access_token_expire_minutes)).timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, Any]:
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        if payload.get("typ") != "access":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail={"code": "INVALID_TOKEN", "message": "Invalid authentication token."},
            )
        return payload
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "TOKEN_EXPIRED", "message": "Session expired. Please refresh or sign in again."},
        ) from exc
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_TOKEN", "message": "Invalid authentication token."},
        ) from exc


async def issue_refresh_token(
    db: AsyncSession,
    user: User,
    response: Response,
    ip_hash: str,
    user_agent: str,
    family_id: str | None = None,
) -> tuple[str, RefreshToken]:
    settings = get_settings()
    raw_token = secrets.token_urlsafe(48)
    token_doc = RefreshToken(
        user_id=user.id,
        token_hash=hash_token(raw_token),
        family_id=family_id or str(uuid4()),
        expires_at=utc_now() + timedelta(days=settings.refresh_token_expire_days),
        ip_hash=ip_hash,
        user_agent=user_agent[:200],
    )
    db.add(token_doc)
    await db.flush()

    is_prod = settings.environment == "production"
    response.set_cookie(
        key="refresh_token",
        value=raw_token,
        httponly=True,
        secure=is_prod,
        samesite="strict",
        max_age=settings.refresh_token_expire_days * 86400,
        path="/api/v1/auth",
    )
    # Double-submit CSRF cookie readable by same-origin JS
    csrf_token = secrets.token_urlsafe(24)
    response.set_cookie(
        key="csrf_token",
        value=csrf_token,
        httponly=False,
        secure=is_prod,
        samesite="strict",
        max_age=settings.refresh_token_expire_days * 86400,
        path="/",
    )
    return raw_token, token_doc


def clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(key="refresh_token", path="/api/v1/auth")
    response.delete_cookie(key="csrf_token", path="/")


async def record_failed_auth(db: AsyncSession, user: User) -> None:
    user.failed_attempts += 1
    if user.failed_attempts >= 5:
        exponent = min(user.failed_attempts - 5, 3)
        lock_minutes = 15 * (2**exponent)
        user.locked_until = utc_now() + timedelta(minutes=lock_minutes)
    user.updated_at = utc_now()
    await db.commit()


def check_not_locked(user: User) -> None:
    if user.locked_until:
        locked = (
            user.locked_until.replace(tzinfo=UTC)
            if user.locked_until.tzinfo is None
            else user.locked_until
        )
        if locked > utc_now():
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail={
                    "code": "ACCOUNT_LOCKED",
                    "message": "Account temporarily locked due to repeated failed attempts. Please try again later.",
                },
            )


def generate_totp_secret() -> tuple[str, str]:
    secret = pyotp.random_base32()
    return secret, encrypt_text(secret) or ""


def verify_totp_code(user: User, code: str | None) -> bool:
    if not user.totp_enabled:
        return True
    if not code or not user.totp_secret_enc:
        return False
    secret = decrypt_text(user.totp_secret_enc)
    if not secret:
        return False
    return bool(pyotp.TOTP(secret).verify(code.strip(), valid_window=1))
