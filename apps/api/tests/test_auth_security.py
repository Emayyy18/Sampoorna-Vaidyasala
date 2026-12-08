from __future__ import annotations

import pyotp
import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.core.database import db_session
from app.models.sql import User
from app.security.auth import generate_totp_secret


@pytest.mark.asyncio
async def test_security_headers_and_health(client: AsyncClient):
    res = await client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.headers["x-content-type-options"] == "nosniff"
    assert res.headers["x-frame-options"] == "DENY"
    assert "default-src 'none'" in res.headers["content-security-policy"]
    assert res.headers.get("x-request-id", "").startswith("req_")

    ready = await client.get("/api/v1/ready")
    assert ready.status_code == 200
    assert ready.json()["database"] is True


@pytest.mark.asyncio
async def test_password_login_phone_and_email_refresh_rotation_and_reuse_detection(
    client: AsyncClient, app_ctx: dict
):
    phone = app_ctx["creds"]["patient_phone"]
    pw = app_ctx["creds"]["patient_password"]

    # Login via phone + password
    phone_login = await client.post("/api/v1/auth/login", json={"identifier": phone, "password": pw})
    assert phone_login.status_code == 200
    data = phone_login.json()
    assert data["access_token"]
    assert data["user"]["patient_code"] == "SV-983"

    # Login via email + password
    email_login = await client.post(
        "/api/v1/auth/login",
        json={"identifier": "anand.patient@example.com", "password": pw},
    )
    assert email_login.status_code == 200
    assert email_login.json()["user"]["patient_code"] == "SV-983"

    old_refresh = client.cookies.get("refresh_token")
    csrf = client.cookies.get("csrf_token")
    assert old_refresh and csrf

    # First rotation succeeds
    rot_res = await client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf})
    assert rot_res.status_code == 200
    new_refresh = client.cookies.get("refresh_token")
    new_csrf = client.cookies.get("csrf_token")
    assert new_refresh and new_refresh != old_refresh and new_csrf

    # Replay of revoked old_refresh triggers family revocation (401 SESSION_REVOKED)
    client.cookies.set("refresh_token", old_refresh)
    replay_res = await client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": new_csrf})
    assert replay_res.status_code == 401
    assert replay_res.json()["code"] == "SESSION_REVOKED"


@pytest.mark.asyncio
async def test_account_lockout_and_no_enumeration(client: AsyncClient, app_ctx: dict):
    from app.core.redis import redis_store

    phone = app_ctx["creds"]["patient_phone"]
    for _ in range(5):
        r = await client.post("/api/v1/auth/login", json={"identifier": phone, "password": "WrongPassword!1"})
        assert r.status_code == 401
        assert r.json()["message"] == "Invalid email, mobile number, or password."

    # 6th rapid attempt triggers sliding-window 429 rate limit
    r_rl = await client.post(
        "/api/v1/auth/login",
        json={"identifier": phone, "password": app_ctx["creds"]["patient_password"]},
    )
    assert r_rl.status_code == 429

    # Even after sliding window resets, DB-level progressive account lockout (423) still blocks!
    await redis_store.reset_for_tests()
    r_locked = await client.post(
        "/api/v1/auth/login",
        json={"identifier": phone, "password": app_ctx["creds"]["patient_password"]},
    )
    assert r_locked.status_code == 423
    assert r_locked.json()["code"] == "ACCOUNT_LOCKED"


@pytest.mark.asyncio
async def test_rate_limiting_triggers_429_with_retry_after(client: AsyncClient):
    for _ in range(5):
        r = await client.post(
            "/api/v1/auth/login",
            json={"identifier": "+919876543210", "password": "WrongPassword!1"},
        )
        assert r.status_code == 401

    blocked = await client.post(
        "/api/v1/auth/login",
        json={"identifier": "+919876543210", "password": "WrongPassword!1"},
    )
    assert blocked.status_code == 429
    assert int(blocked.headers["retry-after"]) >= 1
    assert blocked.json()["code"] == "RATE_LIMIT_EXCEEDED"


@pytest.mark.asyncio
async def test_admin_totp_2fa(client: AsyncClient, app_ctx: dict):
    admin_email = app_ctx["creds"]["admin_email"]
    admin_pw = app_ctx["creds"]["admin_password"]
    secret, enc = generate_totp_secret()
    async with db_session() as db:
        admin_user = await db.scalar(select(User).where(User.email == admin_email))
        assert admin_user is not None
        admin_user.totp_secret_enc = enc
        admin_user.totp_enabled = True
        await db.commit()

    fail_res = await client.post("/api/v1/auth/login", json={"identifier": admin_email, "password": admin_pw})
    assert fail_res.status_code == 401

    totp_now = pyotp.TOTP(secret).now()
    ok_res = await client.post(
        "/api/v1/auth/login",
        json={"identifier": admin_email, "password": admin_pw, "totp_code": totp_now},
    )
    assert ok_res.status_code == 200
    assert ok_res.json()["user"]["totp_enabled"] is True


@pytest.mark.asyncio
async def test_nosql_operator_injection_rejected(client: AsyncClient, app_ctx: dict):
    login = await client.post(
        "/api/v1/auth/login",
        json={"identifier": app_ctx["creds"]["admin_email"], "password": app_ctx["creds"]["admin_password"]},
    )
    token = login.json()["access_token"]
    bad = await client.post(
        "/api/v1/admin/treatments",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "slug": "test-bad-op",
            "category": "chronic_skin",
            "translations": {"en": {"title": "Test", "$ne": "hack"}},
        },
    )
    assert bad.status_code == 400
    assert bad.json()["code"] == "INVALID_INPUT"
