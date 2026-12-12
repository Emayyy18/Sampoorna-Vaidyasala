from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.models.sql import Consent, Patient, RefreshToken, User, utc_now
from app.schemas.api import AuthTokenOut, LoginIn, RegisterIn
from app.security.auth import (
    check_not_locked,
    clear_auth_cookies,
    create_access_token,
    hash_password,
    issue_refresh_token,
    record_failed_auth,
    verify_password,
    verify_totp_code,
)
from app.security.bot_protection import verify_bot_protection
from app.security.crypto import hash_token, mask_email, mask_phone
from app.security.headers import verify_csrf_for_cookie_route
from app.security.rate_limit import enforce_rate_limit, get_client_ip
from app.security.rbac import get_current_user
from app.security.sanitize import normalize_phone
from app.services.audit import write_audit_log
from app.services.google_sheets import google_sheets_service

router = APIRouter(prefix="/auth", tags=["auth"])


def _serialize_user(user: User, patient: Patient | None = None) -> dict:
    return {
        "id": user.id,
        "role": user.role,
        "name": user.name,
        "phone": mask_phone(user.phone),
        "email": mask_email(user.email),
        "patient_code": patient.patient_code if patient else None,
        "preferred_language": patient.preferred_language if patient else "en",
        "totp_enabled": user.totp_enabled,
    }


@router.post("/register", response_model=AuthTokenOut, status_code=status.HTTP_201_CREATED)
async def register_patient(
    payload: RegisterIn,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    ip = get_client_ip(request)
    await verify_bot_protection(payload.website_url, payload.captcha_token, ip)
    if not payload.consent_dpdp:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "CONSENT_REQUIRED", "message": "DPDP health privacy consent is required."},
        )

    phone = normalize_phone(payload.phone)
    email = payload.email.lower() if payload.email else None
    await enforce_rate_limit(request, "register_ip", ip, limit=10, window_seconds=3600)

    conflict_cond = [User.phone == phone]
    if email:
        conflict_cond.append(User.email == email)
    existing = await db.scalar(select(User).where(or_(*conflict_cond)))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "REGISTRATION_CONFLICT", "message": "Unable to complete registration with provided details."},
        )

    user = User(
        role="patient",
        name=payload.name.strip(),
        phone=phone,
        email=email,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    await db.flush()

    count = await db.scalar(select(func.count()).select_from(Patient)) or 0
    seq = 1001 + count
    patient_code = f"SV-{seq}"
    while await db.scalar(select(Patient.id).where(Patient.patient_code == patient_code)):
        seq += 1
        patient_code = f"SV-{seq}"
    patient = Patient(
        user_id=user.id,
        patient_code=patient_code,
        preferred_language=payload.preferred_language,
    )
    db.add(patient)
    db.add(
        Consent(
            user_id=user.id,
            consent_type="dpdp_account",
            granted=True,
            ip_address=ip,
            user_agent=request.headers.get("user-agent", "")[:200],
        )
    )
    try:
        await issue_refresh_token(db, user, response, hash_token(ip), request.headers.get("user-agent", ""))
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "REGISTRATION_CONFLICT", "message": "Unable to complete registration with provided details."},
        ) from exc

    access_token = create_access_token(user)
    await google_sheets_service.sync_patient(patient, user)
    await write_audit_log(
        "PATIENT_REGISTERED",
        "patient",
        patient.id,
        actor_user_id=user.id,
        actor_role="patient",
        request=request,
        db=db,
    )

    settings = get_settings()
    return AuthTokenOut(
        access_token=access_token,
        expires_in=settings.access_token_expire_minutes * 60,
        user=_serialize_user(user, patient),
    )


@router.post("/login", response_model=AuthTokenOut)
async def login_with_password(
    payload: LoginIn,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    ip = get_client_ip(request)
    ident = payload.identifier.strip()
    target = ident.lower() if "@" in ident else normalize_phone(ident)

    await enforce_rate_limit(request, "login_target", target, limit=5, window_seconds=900)
    await enforce_rate_limit(request, "login_ip", ip, limit=15, window_seconds=900)

    user = (
        await db.scalar(select(User).where(User.email == target))
        if "@" in target
        else await db.scalar(select(User).where(User.phone == target))
    )
    if user:
        check_not_locked(user)

    if not user or not user.is_active or user.deleted_at is not None or not verify_password(payload.password, user.password_hash):
        if user:
            await record_failed_auth(db, user)
        await write_audit_log("AUTH_LOGIN_FAIL", "user", user.id if user else None, status="denied", request=request, db=db)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_CREDENTIALS", "message": "Invalid email, mobile number, or password."},
        )

    if not verify_totp_code(user, payload.totp_code):
        await record_failed_auth(db, user)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "TOTP_REQUIRED", "message": "Invalid email, mobile number, or password."},
        )

    user.failed_attempts = 0
    user.locked_until = None
    patient = await db.scalar(select(Patient).where(Patient.user_id == user.id))
    access_token = create_access_token(user)
    await issue_refresh_token(db, user, response, hash_token(ip), request.headers.get("user-agent", ""))
    await db.commit()
    await write_audit_log(
        "AUTH_LOGIN_SUCCESS",
        "user",
        user.id,
        actor_user_id=user.id,
        actor_role=user.role,
        request=request,
        db=db,
    )

    settings = get_settings()
    return AuthTokenOut(
        access_token=access_token,
        expires_in=settings.access_token_expire_minutes * 60,
        user=_serialize_user(user, patient),
    )


@router.post("/refresh", response_model=AuthTokenOut)
async def refresh_session(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    verify_csrf_for_cookie_route(request)
    raw_token = request.cookies.get("refresh_token")
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "REFRESH_MISSING", "message": "Session expired. Please sign in again."},
        )

    token_hash = hash_token(raw_token)
    token_doc = await db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
    now = utc_now()

    if not token_doc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "REFRESH_INVALID", "message": "Invalid refresh token."},
        )

    if token_doc.revoked_at is not None:
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.family_id == token_doc.family_id)
            .values(revoked_at=now)
        )
        await db.commit()
        await write_audit_log(
            "REFRESH_TOKEN_REUSE_DETECTED",
            "refresh_token",
            token_doc.family_id,
            actor_user_id=token_doc.user_id,
            status="denied",
            request=request,
            db=db,
        )
        clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "SESSION_REVOKED", "message": "Security check failed. Please sign in again."},
        )

    if token_doc.expires_at < now:
        clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "REFRESH_EXPIRED", "message": "Session expired. Please sign in again."},
        )

    user = await db.scalar(select(User).where(User.id == token_doc.user_id))
    if not user or not user.is_active or user.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_ACCOUNT", "message": "Account unavailable."},
        )

    ip = get_client_ip(request)
    _, new_doc = await issue_refresh_token(
        db,
        user,
        response,
        hash_token(ip),
        request.headers.get("user-agent", ""),
        family_id=token_doc.family_id,
    )
    token_doc.revoked_at = now
    token_doc.replaced_by_id = new_doc.id
    await db.commit()

    patient = await db.scalar(select(Patient).where(Patient.user_id == user.id))
    settings = get_settings()
    return AuthTokenOut(
        access_token=create_access_token(user),
        expires_in=settings.access_token_expire_minutes * 60,
        user=_serialize_user(user, patient),
    )


@router.post("/logout")
async def logout(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    verify_csrf_for_cookie_route(request)
    raw_token = request.cookies.get("refresh_token")
    if raw_token:
        token_doc = await db.scalar(
            select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_token))
        )
        if token_doc:
            now = utc_now()
            await db.execute(
                update(RefreshToken)
                .where(RefreshToken.family_id == token_doc.family_id)
                .values(revoked_at=now)
            )
            await db.commit()
    clear_auth_cookies(response)
    await write_audit_log(
        "AUTH_LOGOUT",
        "user",
        current_user.id,
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        request=request,
        db=db,
    )
    return {"message": "Signed out successfully."}
