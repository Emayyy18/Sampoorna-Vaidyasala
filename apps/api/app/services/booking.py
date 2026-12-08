from __future__ import annotations

import asyncio
import secrets
from datetime import UTC, date, datetime, time, timedelta, timezone
from typing import Literal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clinic_config import get_clinic_profile
from app.models.sql import (
    Appointment,
    Doctor,
    DoctorSchedule,
    Location,
    Patient,
    Treatment,
    new_uuid,
    utc_now,
)
from app.security.crypto import encrypt_text, hash_token
from app.services.notifications import notification_dispatcher
from app.services.video import build_video_meeting_link

IST = timezone(timedelta(hours=5, minutes=30), name="IST")
_slot_locks: dict[str, asyncio.Lock] = {}


def _get_slot_lock(doctor_id: str, slot_start: datetime) -> asyncio.Lock:
    key = f"{doctor_id}:{slot_start.isoformat()}"
    lock = _slot_locks.get(key)
    if lock is None:
        lock = asyncio.Lock()
        _slot_locks[key] = lock
    return lock


async def list_available_slots(
    db: AsyncSession,
    doctor_id: str,
    target_date: date,
    mode: Literal["in_clinic", "online"] = "in_clinic",
) -> list[dict]:
    day_of_week = target_date.weekday()
    schedules = (
        await db.scalars(
            select(DoctorSchedule).where(
                DoctorSchedule.doctor_id == doctor_id,
                DoctorSchedule.day_of_week == day_of_week,
                DoctorSchedule.is_active.is_(True),
            )
        )
    ).all()

    if not schedules:
        return []

    day_start_ist = datetime.combine(target_date, time.min, tzinfo=IST)
    day_end_ist = datetime.combine(target_date, time.max, tzinfo=IST)
    day_start_utc = day_start_ist.astimezone(UTC)
    day_end_utc = day_end_ist.astimezone(UTC)

    active_appts = (
        await db.scalars(
            select(Appointment).where(
                Appointment.doctor_id == doctor_id,
                Appointment.slot_start >= day_start_utc,
                Appointment.slot_start <= day_end_utc,
                Appointment.status.in_(["confirmed", "rescheduled"]),
            )
        )
    ).all()

    booked_starts = set()
    for a in active_appts:
        dt = (
            a.slot_start.replace(tzinfo=UTC)
            if a.slot_start.tzinfo is None
            else a.slot_start.astimezone(UTC)
        )
        booked_starts.add(dt)

    now_utc = utc_now()
    slots: list[dict] = []
    for sched in schedules:
        if mode == "online" and not sched.supports_online:
            continue
        if mode == "in_clinic" and not sched.supports_in_clinic:
            continue

        sh, sm = map(int, sched.start_time.split(":"))
        eh, em = map(int, sched.end_time.split(":"))
        cursor_ist = datetime.combine(target_date, time(sh, sm), tzinfo=IST)
        end_ist = datetime.combine(target_date, time(eh, em), tzinfo=IST)
        delta = timedelta(minutes=sched.slot_duration_mins)

        while cursor_ist + delta <= end_ist:
            slot_start_utc = cursor_ist.astimezone(UTC)
            slot_end_utc = (cursor_ist + delta).astimezone(UTC)
            is_future = slot_start_utc > now_utc + timedelta(minutes=15)
            is_open = slot_start_utc not in booked_starts
            slots.append(
                {
                    "slot_start": slot_start_utc.isoformat(),
                    "slot_end": slot_end_utc.isoformat(),
                    "label_ist": cursor_ist.strftime("%I:%M %p"),
                    "available": is_future and is_open,
                }
            )
            cursor_ist += delta
    return slots


async def create_appointment_atomic(
    db: AsyncSession,
    *,
    doctor: Doctor,
    location: Location,
    treatment: Treatment | None,
    patient: Patient | None,
    mode: Literal["in_clinic", "online"],
    slot_start: datetime,
    patient_name: str,
    patient_phone: str,
    patient_email: str | None,
    notes: str | None,
    idempotency_key: str | None,
) -> tuple[Appointment, str]:
    if idempotency_key:
        existing_idemp = await db.scalar(
            select(Appointment).where(Appointment.idempotency_key == idempotency_key)
        )
        if existing_idemp:
            return existing_idemp, ""

    slot_utc = (
        slot_start.replace(tzinfo=UTC)
        if slot_start.tzinfo is None
        else slot_start.astimezone(UTC)
    )
    if slot_utc <= utc_now():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_SLOT", "message": "Appointment slot must be in the future."},
        )

    slot_ist = slot_utc.astimezone(IST)
    available_slots = await list_available_slots(db, doctor.id, slot_ist.date(), mode)
    matched = next((s for s in available_slots if s["slot_start"] == slot_utc.isoformat()), None)
    if not matched:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_SLOT", "message": "Selected time slot is outside doctor's schedule."},
        )
    if not matched["available"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "SLOT_ALREADY_BOOKED", "message": "This consultation slot is no longer available."},
        )

    slot_end_utc = datetime.fromisoformat(matched["slot_end"])
    raw_manage_token = secrets.token_urlsafe(32)
    ref_code = f"SV-{slot_ist.strftime('%Y%m%d')}-{secrets.randbelow(9000) + 1000}"
    appt_id = new_uuid()

    appt = Appointment(
        id=appt_id,
        reference_code=ref_code,
        patient_id=patient.id if patient else None,
        doctor_id=doctor.id,
        location_id=location.id,
        treatment_id=treatment.id if treatment else None,
        mode=mode,
        slot_start=slot_utc,
        slot_end=slot_end_utc,
        status="confirmed",
        patient_name=patient_name,
        patient_phone=patient_phone,
        patient_email=patient_email,
        notes_enc=encrypt_text(notes),
        meeting_link=build_video_meeting_link(appt_id, doctor.slug) if mode == "online" else None,
        manage_token_hash=hash_token(raw_manage_token),
        idempotency_key=idempotency_key,
    )

    lock = _get_slot_lock(doctor.id, slot_utc)
    async with lock:
        conflict = await db.scalar(
            select(Appointment).where(
                Appointment.doctor_id == doctor.id,
                Appointment.slot_start == slot_utc,
                Appointment.status.in_(["confirmed", "rescheduled"]),
            )
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "SLOT_ALREADY_BOOKED", "message": "This consultation slot is no longer available."},
            )
        try:
            db.add(appt)
            await db.commit()
            await db.refresh(appt)
        except IntegrityError as exc:
            await db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "SLOT_ALREADY_BOOKED", "message": "This consultation slot is no longer available."},
            ) from exc

    profile = get_clinic_profile()
    manage_url = f"{profile['domain']}/en/appointments/manage?ref={appt.reference_code}&token={raw_manage_token}"
    await notification_dispatcher.send_booking_confirmation(
        phone=patient_phone,
        email=patient_email,
        reference_code=appt.reference_code,
        doctor_name=doctor.name_en,
        slot_label=slot_ist.strftime("%d %b %Y, %I:%M %p IST"),
        manage_url=manage_url,
    )
    return appt, raw_manage_token


async def reschedule_appointment_atomic(
    db: AsyncSession,
    appt: Appointment,
    new_slot_start: datetime,
) -> Appointment:
    if appt.status in ("cancelled", "completed"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "CANNOT_RESCHEDULE", "message": "This appointment can no longer be rescheduled."},
        )

    slot_utc = (
        new_slot_start.replace(tzinfo=UTC)
        if new_slot_start.tzinfo is None
        else new_slot_start.astimezone(UTC)
    )
    slot_ist = slot_utc.astimezone(IST)
    available = await list_available_slots(db, appt.doctor_id, slot_ist.date(), appt.mode)  # type: ignore[arg-type]
    matched = next((s for s in available if s["slot_start"] == slot_utc.isoformat() and s["available"]), None)
    if not matched:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "SLOT_ALREADY_BOOKED", "message": "Selected slot is unavailable."},
        )

    lock = _get_slot_lock(appt.doctor_id, slot_utc)
    async with lock:
        conflict = await db.scalar(
            select(Appointment).where(
                Appointment.doctor_id == appt.doctor_id,
                Appointment.slot_start == slot_utc,
                Appointment.id != appt.id,
                Appointment.status.in_(["confirmed", "rescheduled"]),
            )
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "SLOT_ALREADY_BOOKED", "message": "Selected slot is unavailable."},
            )
        appt.slot_start = slot_utc
        appt.slot_end = datetime.fromisoformat(matched["slot_end"])
        appt.status = "rescheduled"
        appt.updated_at = utc_now()
        try:
            await db.commit()
            await db.refresh(appt)
        except IntegrityError as exc:
            await db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "SLOT_ALREADY_BOOKED", "message": "Selected slot is unavailable."},
            ) from exc
    return appt
