from __future__ import annotations

from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.sql import CallbackRequest, Doctor, Location, Treatment
from app.schemas.api import CallbackIn
from app.security.bot_protection import verify_bot_protection
from app.security.crypto import hash_token
from app.security.rate_limit import enforce_rate_limit, get_client_ip
from app.security.sanitize import normalize_phone
from app.services.audit import write_audit_log
from app.services.booking import list_available_slots
from app.services.google_sheets import google_sheets_service
from app.services.notifications import notification_dispatcher

router = APIRouter(tags=["public"])


@router.get("/locations")
async def get_locations(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    total = await db.scalar(
        select(func.count()).select_from(Location).where(Location.is_active.is_(True))
    ) or 0
    items = (
        await db.scalars(
            select(Location)
            .where(Location.is_active.is_(True))
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    return {"items": [x.to_dict() for x in items], "total": total, "page": page, "page_size": page_size}


@router.get("/doctors")
async def get_doctors(
    location_id: str | None = None,
    specialty: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Doctor).where(Doctor.is_active.is_(True))
    if location_id:
        stmt = stmt.where(Doctor.location_id == location_id)

    if specialty:
        doctors_all = (await db.scalars(stmt)).all()
        needle = specialty.strip().lower()
        matched = [
            d
            for d in doctors_all
            if needle in d.specialty_en.lower() or needle in d.specialty_ta.lower()
        ]
        total = len(matched)
        sliced = matched[(page - 1) * page_size : page * page_size]
        return {"items": [d.to_dict() for d in sliced], "total": total, "page": page, "page_size": page_size}

    count_stmt = select(func.count()).select_from(Doctor).where(Doctor.is_active.is_(True))
    if location_id:
        count_stmt = count_stmt.where(Doctor.location_id == location_id)
    total = await db.scalar(count_stmt) or 0
    items = (
        await db.scalars(stmt.offset((page - 1) * page_size).limit(page_size))
    ).all()
    return {"items": [d.to_dict() for d in items], "total": total, "page": page, "page_size": page_size}


@router.get("/treatments")
async def get_treatments(
    category: str | None = None,
    search: str | None = None,
    featured: bool | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Treatment).where(Treatment.is_published.is_(True))
    if category:
        stmt = stmt.where(Treatment.category == category)
    if featured is not None:
        stmt = stmt.where(Treatment.is_featured.is_(featured))

    all_items = (await db.scalars(stmt.order_by(Treatment.display_order.asc()))).all()
    if search:
        q = search.strip().lower()
        all_items = [
            t
            for t in all_items
            if any(
                q in str(tr.get("title", "")).lower()
                or q in str(tr.get("subtitle", "")).lower()
                or q in str(tr.get("overview", "")).lower()
                for tr in t.translations.values()
            )
        ]
    total = len(all_items)
    sliced = all_items[(page - 1) * page_size : page * page_size]
    return {"items": [t.to_dict() for t in sliced], "total": total, "page": page, "page_size": page_size}


@router.get("/treatments/{slug}")
async def get_treatment_detail(slug: str, db: AsyncSession = Depends(get_db)):
    item = await db.scalar(
        select(Treatment).where(Treatment.slug == slug, Treatment.is_published.is_(True))
    )
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "TREATMENT_NOT_FOUND", "message": "Treatment not found."},
        )
    related = (
        await db.scalars(
            select(Treatment)
            .where(
                Treatment.category == item.category,
                Treatment.slug != item.slug,
                Treatment.is_published.is_(True),
            )
            .limit(3)
        )
    ).all()
    return {"treatment": item.to_dict(), "related": [r.to_dict() for r in related]}


@router.get("/availability")
async def get_availability(
    doctor_id: str,
    target_date: date = Query(..., alias="date"),
    mode: Literal["in_clinic", "online"] = "in_clinic",
    db: AsyncSession = Depends(get_db),
):
    doctor = await db.scalar(
        select(Doctor).where(Doctor.id == doctor_id, Doctor.is_active.is_(True))
    )
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "DOCTOR_NOT_FOUND", "message": "Doctor not found."},
        )
    slots = await list_available_slots(db, doctor_id, target_date, mode)
    return {"doctor_id": doctor_id, "date": target_date.isoformat(), "mode": mode, "slots": slots}


@router.post("/callbacks", status_code=status.HTTP_201_CREATED)
async def create_callback(
    payload: CallbackIn,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    ip = get_client_ip(request)
    await verify_bot_protection(payload.website_url, payload.captcha_token, ip)
    phone = normalize_phone(payload.phone)

    await enforce_rate_limit(request, "cb_ip", ip, limit=5, window_seconds=3600)
    await enforce_rate_limit(request, "cb_phone", phone, limit=3, window_seconds=3600)

    loc = None
    if payload.preferred_location_slug:
        loc = await db.scalar(
            select(Location).where(Location.slug == payload.preferred_location_slug)
        )

    cb = CallbackRequest(
        name=payload.name.strip(),
        phone=phone,
        preferred_location_id=loc.id if loc else None,
        preferred_location_slug=payload.preferred_location_slug,
        condition_note=payload.condition_note.strip() if payload.condition_note else None,
        source_ip_hash=hash_token(ip),
    )
    db.add(cb)
    await db.commit()
    await db.refresh(cb)

    await google_sheets_service.sync_callback(cb)
    await notification_dispatcher.notify_staff_callback(cb.id, cb.preferred_location_slug)
    await write_audit_log("CALLBACK_CREATED", "callback", cb.id, request=request, db=db)

    return {
        "id": cb.id,
        "status": cb.status,
        "eta_minutes": 15,
        "message": "Callback request received. Our clinical desk will contact you within 15 minutes.",
    }
