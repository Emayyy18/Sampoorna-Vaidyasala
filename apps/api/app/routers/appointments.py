from __future__ import annotations

import hmac

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.sql import (
    Appointment,
    Consent,
    Doctor,
    Location,
    Patient,
    Treatment,
    User,
    utc_now,
)
from app.schemas.api import AppointmentCreateIn, AppointmentRescheduleIn
from app.security.auth import decode_access_token
from app.security.bot_protection import verify_bot_protection
from app.security.crypto import hash_token
from app.security.rate_limit import enforce_rate_limit, get_client_ip
from app.security.rbac import bearer_scheme, get_current_patient
from app.security.sanitize import normalize_phone
from app.services.audit import write_audit_log
from app.services.booking import create_appointment_atomic, reschedule_appointment_atomic
from app.services.google_sheets import google_sheets_service

router = APIRouter(prefix="/appointments", tags=["appointments"])


def _serialize_appt(
    appt: Appointment,
    doctor: Doctor | None = None,
    location: Location | None = None,
) -> dict:
    return {
        "id": appt.id,
        "reference_code": appt.reference_code,
        "doctor_id": appt.doctor_id,
        "doctor_name": doctor.name_en if doctor else None,
        "doctor_name_ta": doctor.name_ta if doctor else None,
        "location_id": appt.location_id,
        "location_name": location.name_en if location else None,
        "treatment_id": appt.treatment_id,
        "mode": appt.mode,
        "slot_start": appt.slot_start.isoformat(),
        "slot_end": appt.slot_end.isoformat(),
        "status": appt.status,
        "patient_name": appt.patient_name,
        "meeting_link": appt.meeting_link,
        "created_at": appt.created_at.isoformat(),
    }


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_appointment(
    payload: AppointmentCreateIn,
    request: Request,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    db: AsyncSession = Depends(get_db),
):
    ip = get_client_ip(request)
    await verify_bot_protection(payload.website_url, payload.captcha_token, ip)
    if not payload.consent_medical:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "CONSENT_REQUIRED", "message": "Medical consultation consent is required."},
        )

    phone = normalize_phone(payload.patient_phone)
    await enforce_rate_limit(request, "book_ip", ip, limit=5, window_seconds=3600)
    await enforce_rate_limit(request, "book_phone", phone, limit=3, window_seconds=3600)

    location = await db.scalar(
        select(Location).where(Location.slug == payload.location_slug, Location.is_active.is_(True))
    )
    if not location:
        raise HTTPException(status_code=404, detail={"code": "LOCATION_NOT_FOUND", "message": "Location not found."})

    doctor = await db.scalar(
        select(Doctor).where(Doctor.id == payload.doctor_id, Doctor.is_active.is_(True))
    )
    if not doctor:
        raise HTTPException(status_code=404, detail={"code": "DOCTOR_NOT_FOUND", "message": "Doctor not found."})

    treatment = None
    if payload.treatment_slug:
        treatment = await db.scalar(select(Treatment).where(Treatment.slug == payload.treatment_slug))

    patient = None
    existing_user = await db.scalar(select(User).where(User.phone == phone))
    if existing_user:
        patient = await db.scalar(select(Patient).where(Patient.user_id == existing_user.id))

    appt, raw_manage_token = await create_appointment_atomic(
        db,
        doctor=doctor,
        location=location,
        treatment=treatment,
        patient=patient,
        mode=payload.mode,
        slot_start=payload.slot_start,
        patient_name=payload.patient_name.strip(),
        patient_phone=phone,
        patient_email=payload.patient_email.lower() if payload.patient_email else None,
        notes=payload.notes.strip() if payload.notes else None,
        idempotency_key=idempotency_key,
    )

    db.add(
        Consent(
            user_id=existing_user.id if existing_user else None,
            session_ref=appt.reference_code,
            consent_type="medical_booking",
            granted=True,
            ip_address=ip,
            user_agent=request.headers.get("user-agent", "")[:200],
        )
    )
    await db.commit()

    await write_audit_log(
        "APPOINTMENT_BOOKED",
        "appointment",
        appt.id,
        request=request,
        metadata={"ref": appt.reference_code},
        db=db,
    )
    tr_title = (
        str(treatment.translations["en"].get("title", ""))
        if treatment and "en" in treatment.translations
        else ""
    )
    await google_sheets_service.sync_appointment(appt, doctor.name_en, location.name_en, tr_title)
    if appt.patient_id:
        await google_sheets_service.sync_patients_info_tab()

    return {
        "appointment": _serialize_appt(appt, doctor, location),
        "manage_token": raw_manage_token,
    }


@router.get("/me")
async def my_appointments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: tuple[User, Patient] = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    _, patient = ctx
    total = await db.scalar(
        select(func.count()).select_from(Appointment).where(Appointment.patient_id == patient.id)
    ) or 0
    items = (
        await db.scalars(
            select(Appointment)
            .where(Appointment.patient_id == patient.id)
            .order_by(Appointment.slot_start.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    doctors = {d.id: d for d in (await db.scalars(select(Doctor))).all()}
    locations = {loc.id: loc for loc in (await db.scalars(select(Location))).all()}
    return {
        "items": [_serialize_appt(a, doctors.get(a.doctor_id), locations.get(a.location_id)) for a in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/manage")
async def get_managed_appointment(
    ref: str,
    token: str,
    db: AsyncSession = Depends(get_db),
):
    appt = await db.scalar(select(Appointment).where(Appointment.reference_code == ref))
    if not appt or not hmac.compare_digest(appt.manage_token_hash, hash_token(token)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "INVALID_MANAGE_LINK", "message": "Appointment management link is invalid or expired."},
        )
    doctor = await db.scalar(select(Doctor).where(Doctor.id == appt.doctor_id))
    location = await db.scalar(select(Location).where(Location.id == appt.location_id))
    return {"appointment": _serialize_appt(appt, doctor, location)}


async def _authorize_appointment_mutation(
    db: AsyncSession,
    appt: Appointment,
    request: Request,
    manage_token: str | None,
) -> User | None:
    if manage_token:
        if hmac.compare_digest(appt.manage_token_hash, hash_token(manage_token)):
            return None
        raise HTTPException(status_code=403, detail={"code": "INVALID_MANAGE_TOKEN", "message": "Invalid management token."})

    creds = await bearer_scheme(request)
    if not creds:
        raise HTTPException(status_code=401, detail={"code": "AUTH_REQUIRED", "message": "Authentication required."})
    payload = decode_access_token(creds.credentials)
    user = await db.scalar(select(User).where(User.id == payload["sub"]))
    if not user or not user.is_active or user.deleted_at is not None:
        raise HTTPException(status_code=401, detail={"code": "AUTH_REQUIRED", "message": "Authentication required."})
    if user.role in ("admin", "receptionist", "doctor"):
        return user
    patient = await db.scalar(select(Patient).where(Patient.user_id == user.id))
    if not patient or appt.patient_id != patient.id:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "Access denied."})
    return user


@router.patch("/{appointment_id}/reschedule")
async def reschedule_appointment(
    appointment_id: str,
    payload: AppointmentRescheduleIn,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    appt = await db.scalar(select(Appointment).where(Appointment.id == appointment_id))
    if not appt:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Appointment not found."})
    actor = await _authorize_appointment_mutation(db, appt, request, payload.manage_token)
    updated = await reschedule_appointment_atomic(db, appt, payload.slot_start)
    await write_audit_log(
        "APPOINTMENT_RESCHEDULED",
        "appointment",
        updated.id,
        actor_user_id=actor.id if actor else None,
        actor_role=actor.role if actor else "manage_token",
        request=request,
        db=db,
    )
    doctor = await db.scalar(select(Doctor).where(Doctor.id == updated.doctor_id))
    location = await db.scalar(select(Location).where(Location.id == updated.location_id))
    await google_sheets_service.sync_appointment(
        updated,
        doctor.name_en if doctor else updated.doctor_id,
        location.name_en if location else updated.location_id,
    )
    if updated.patient_id:
        await google_sheets_service.sync_patients_info_tab()
    return {"appointment": _serialize_appt(updated, doctor, location)}


@router.delete("/{appointment_id}")
async def cancel_appointment(
    appointment_id: str,
    request: Request,
    manage_token: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    appt = await db.scalar(select(Appointment).where(Appointment.id == appointment_id))
    if not appt:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Appointment not found."})
    actor = await _authorize_appointment_mutation(db, appt, request, manage_token)
    appt.status = "cancelled"
    appt.updated_at = utc_now()
    await db.commit()
    await db.refresh(appt)

    doctor = await db.scalar(select(Doctor).where(Doctor.id == appt.doctor_id))
    location = await db.scalar(select(Location).where(Location.id == appt.location_id))
    await google_sheets_service.sync_appointment(
        appt,
        doctor.name_en if doctor else appt.doctor_id,
        location.name_en if location else appt.location_id,
    )
    await write_audit_log(
        "APPOINTMENT_CANCELLED",
        "appointment",
        appt.id,
        actor_user_id=actor.id if actor else None,
        actor_role=actor.role if actor else "manage_token",
        request=request,
        db=db,
    )
    return {"message": "Appointment cancelled.", "status": appt.status}
