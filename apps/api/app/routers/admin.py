from __future__ import annotations

from datetime import UTC, datetime

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Request,
    Response,
    UploadFile,
    status,
)
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.models.sql import (
    Appointment,
    AuditLog,
    CallbackRequest,
    Doctor,
    DoctorSchedule,
    Location,
    MedicalRecord,
    Message,
    Patient,
    Treatment,
    TreatmentTranslation,
    User,
    utc_now,
)
from app.schemas.api import (
    AppointmentStatusPatchIn,
    CallbackStatusPatchIn,
    DoctorUpsertIn,
    LocationUpsertIn,
    PrescriptionIssueIn,
    ScheduleCreateIn,
    TreatmentUpsertIn,
)
from app.security.crypto import decrypt_text, encrypt_text, mask_phone
from app.security.rbac import require_roles
from app.security.sanitize import reject_nosql_operators, sanitize_rich_html
from app.services.audit import write_audit_log
from app.services.google_sheets import TAB_HEADERS, google_sheets_service
from app.services.prescription import build_prescription_pdf_bytes, format_prescription_summary
from app.services.storage import save_encrypted_system_bytes, save_encrypted_upload

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/dashboard")
async def admin_dashboard(
    staff: User = Depends(require_roles("admin", "doctor", "receptionist")),
    db: AsyncSession = Depends(get_db),
):
    now = utc_now()
    start_today = datetime(now.year, now.month, now.day, tzinfo=UTC)
    today_appts = await db.scalar(
        select(func.count()).select_from(Appointment).where(Appointment.slot_start >= start_today)
    ) or 0
    new_callbacks = await db.scalar(
        select(func.count()).select_from(CallbackRequest).where(CallbackRequest.status == "new")
    ) or 0
    total_callbacks = await db.scalar(select(func.count()).select_from(CallbackRequest)) or 0
    converted = await db.scalar(
        select(func.count()).select_from(CallbackRequest).where(CallbackRequest.status == "closed")
    ) or 0
    total_patients = await db.scalar(select(func.count()).select_from(Patient)) or 0

    return {
        "staff_name": staff.name,
        "staff_role": staff.role,
        "today_appointments": today_appts,
        "new_callbacks": new_callbacks,
        "total_callbacks": total_callbacks,
        "callback_conversion_rate": round((converted / total_callbacks) * 100, 1) if total_callbacks else 0.0,
        "total_patients": total_patients,
    }


@router.get("/appointments")
async def list_all_appointments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_roles("admin", "doctor", "receptionist")),
    db: AsyncSession = Depends(get_db),
):
    total = await db.scalar(select(func.count()).select_from(Appointment)) or 0
    items = (
        await db.scalars(
            select(Appointment)
            .order_by(Appointment.slot_start.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    return {"items": [x.to_dict() for x in items], "total": total, "page": page, "page_size": page_size}


@router.patch("/appointments/{appointment_id}")
async def update_appointment_status(
    appointment_id: str,
    payload: AppointmentStatusPatchIn,
    request: Request,
    staff: User = Depends(require_roles("admin", "doctor", "receptionist")),
    db: AsyncSession = Depends(get_db),
):
    appt = await db.scalar(select(Appointment).where(Appointment.id == appointment_id))
    if not appt:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Appointment not found."})
    appt.status = payload.status
    appt.updated_at = utc_now()
    await db.commit()
    await db.refresh(appt)
    await write_audit_log(
        "ADMIN_APPT_STATUS",
        "appointment",
        appt.id,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        db=db,
    )
    return {"appointment": appt.to_dict()}


@router.get("/callbacks")
async def list_callbacks(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_roles("admin", "receptionist")),
    db: AsyncSession = Depends(get_db),
):
    total = await db.scalar(select(func.count()).select_from(CallbackRequest)) or 0
    items = (
        await db.scalars(
            select(CallbackRequest)
            .order_by(CallbackRequest.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    return {"items": [x.to_dict() for x in items], "total": total, "page": page, "page_size": page_size}


@router.patch("/callbacks/{callback_id}")
async def update_callback_status(
    callback_id: str,
    payload: CallbackStatusPatchIn,
    request: Request,
    staff: User = Depends(require_roles("admin", "receptionist")),
    db: AsyncSession = Depends(get_db),
):
    cb = await db.scalar(select(CallbackRequest).where(CallbackRequest.id == callback_id))
    if not cb:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Callback not found."})
    cb.status = payload.status
    cb.assigned_to = staff.id
    cb.updated_at = utc_now()
    await db.commit()
    await db.refresh(cb)
    await write_audit_log(
        "ADMIN_CALLBACK_STATUS",
        "callback",
        cb.id,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        db=db,
    )
    return {"callback": cb.to_dict()}


def _sanitize_translations(raw_translations: dict) -> dict[str, dict]:
    reject_nosql_operators(raw_translations)
    sanitized: dict[str, dict] = {}
    for lang, data in raw_translations.items():
        if lang not in ("en", "ta"):
            continue
        cleaned = dict(data)
        if "overview" in cleaned and isinstance(cleaned["overview"], str):
            cleaned["overview"] = sanitize_rich_html(cleaned["overview"])
        sanitized[lang] = TreatmentTranslation(**cleaned).model_dump()
    return sanitized


@router.post("/treatments", status_code=status.HTTP_201_CREATED)
async def create_treatment(
    payload: TreatmentUpsertIn,
    request: Request,
    staff: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
):
    sanitized_translations = _sanitize_translations(payload.translations)
    existing = await db.scalar(select(Treatment).where(Treatment.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=409, detail={"code": "SLUG_EXISTS", "message": "Treatment slug already exists."})

    t = Treatment(
        slug=payload.slug,
        category=payload.category,
        icon_key=payload.icon_key,
        image_url=payload.image_url,
        is_featured=payload.is_featured,
        display_order=payload.display_order,
        is_published=payload.is_published,
        translations=sanitized_translations,
    )
    db.add(t)
    await db.commit()
    await db.refresh(t)
    await write_audit_log(
        "ADMIN_TREATMENT_CREATED",
        "treatment",
        t.id,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        db=db,
    )
    return {"treatment": t.to_dict()}


@router.put("/treatments/{treatment_id}")
async def update_treatment(
    treatment_id: str,
    payload: TreatmentUpsertIn,
    request: Request,
    staff: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
):
    t = await db.scalar(select(Treatment).where(Treatment.id == treatment_id))
    if not t:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Treatment not found."})
    sanitized_translations = _sanitize_translations(payload.translations)

    t.slug = payload.slug
    t.category = payload.category
    t.icon_key = payload.icon_key
    t.image_url = payload.image_url
    t.is_featured = payload.is_featured
    t.display_order = payload.display_order
    t.is_published = payload.is_published
    t.translations = sanitized_translations
    t.updated_at = utc_now()
    try:
        await db.commit()
        await db.refresh(t)
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status_code=409, detail={"code": "SLUG_EXISTS", "message": "Treatment slug already exists."}) from exc

    await write_audit_log(
        "ADMIN_TREATMENT_UPDATED",
        "treatment",
        t.id,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        db=db,
    )
    return {"treatment": t.to_dict()}


@router.delete("/treatments/{treatment_id}")
async def delete_treatment(
    treatment_id: str,
    request: Request,
    staff: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
):
    t = await db.scalar(select(Treatment).where(Treatment.id == treatment_id))
    if not t:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Treatment not found."})
    await db.delete(t)
    await db.commit()
    await write_audit_log(
        "ADMIN_TREATMENT_DELETED",
        "treatment",
        treatment_id,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        db=db,
    )
    return {"message": "Treatment deleted."}


@router.post("/doctors", status_code=status.HTTP_201_CREATED)
async def create_doctor(
    payload: DoctorUpsertIn,
    request: Request,
    staff: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
):
    doc = Doctor(**payload.model_dump())
    db.add(doc)
    try:
        await db.commit()
        await db.refresh(doc)
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status_code=409, detail={"code": "CONFLICT", "message": "Doctor slug or foreign reference invalid."}) from exc
    await write_audit_log(
        "ADMIN_DOCTOR_CREATED",
        "doctor",
        doc.id,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        db=db,
    )
    return {"doctor": doc.to_dict()}


@router.post("/locations", status_code=status.HTTP_201_CREATED)
async def create_location(
    payload: LocationUpsertIn,
    request: Request,
    staff: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
):
    loc = Location(**payload.model_dump())
    db.add(loc)
    try:
        await db.commit()
        await db.refresh(loc)
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status_code=409, detail={"code": "SLUG_EXISTS", "message": "Location slug already exists."}) from exc
    await write_audit_log(
        "ADMIN_LOCATION_CREATED",
        "location",
        loc.id,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        db=db,
    )
    return {"location": loc.to_dict()}


@router.post("/schedules", status_code=status.HTTP_201_CREATED)
async def create_schedule(
    payload: ScheduleCreateIn,
    request: Request,
    staff: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
):
    sched = DoctorSchedule(**payload.model_dump())
    db.add(sched)
    try:
        await db.commit()
        await db.refresh(sched)
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status_code=400, detail={"code": "INVALID_REFERENCE", "message": "Invalid doctor or location reference."}) from exc
    await write_audit_log(
        "ADMIN_SCHEDULE_CREATED",
        "doctor_schedule",
        sched.id,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        db=db,
    )
    return {"schedule": sched.to_dict()}


@router.get("/patients")
async def list_patients(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_roles("admin", "doctor")),
    db: AsyncSession = Depends(get_db),
):
    total = await db.scalar(select(func.count()).select_from(Patient)) or 0
    patients = (
        await db.scalars(
            select(Patient).offset((page - 1) * page_size).limit(page_size)
        )
    ).all()
    users = {
        u.id: u for u in (await db.scalars(select(User).where(User.role == "patient"))).all()
    }
    items = []
    for p in patients:
        u = users.get(p.user_id)
        items.append(
            {
                "id": p.id,
                "patient_code": p.patient_code,
                "name": u.name if u else "Unknown",
                "phone": mask_phone(u.phone) if u else "",
                "preferred_language": p.preferred_language,
            }
        )
    return {"items": items, "total": total, "page": page, "page_size": page_size}


@router.post("/records", status_code=status.HTTP_201_CREATED)
async def upload_patient_record(
    request: Request,
    patient_id: str = Form(...),
    record_type: str = Form(..., pattern="^(visit|prescription|lab)$"),
    title: str = Form(..., min_length=2, max_length=160),
    summary: str = Form(..., min_length=2, max_length=2000),
    visit_date: datetime = Form(...),
    file: UploadFile = File(...),
    staff: User = Depends(require_roles("admin", "doctor")),
    db: AsyncSession = Depends(get_db),
):
    patient = await db.scalar(select(Patient).where(Patient.id == patient_id))
    if not patient:
        raise HTTPException(status_code=404, detail={"code": "PATIENT_NOT_FOUND", "message": "Patient not found."})

    doctor_doc = await db.scalar(select(Doctor).where(Doctor.user_id == staff.id))
    file_key, mime_type, size_bytes, checksum = await save_encrypted_upload(file)
    rec = MedicalRecord(
        patient_id=patient.id,
        doctor_id=doctor_doc.id if doctor_doc else None,
        record_type=record_type,
        title=title.strip(),
        summary_enc=encrypt_text(summary.strip()) or "",
        file_key=file_key,
        mime_type=mime_type,
        file_size_bytes=size_bytes,
        sha256_checksum=checksum,
        visit_date=visit_date,
    )
    db.add(rec)
    await db.commit()
    await db.refresh(rec)
    await write_audit_log(
        "ADMIN_RECORD_UPLOADED",
        "medical_record",
        rec.id,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        db=db,
    )
    await google_sheets_service.sync_patients_info_tab()
    return {"record_id": rec.id, "patient_id": patient.id, "title": rec.title}


@router.get("/prescriptions")
async def list_issued_prescriptions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_roles("admin", "doctor")),
    db: AsyncSession = Depends(get_db),
):
    total = await db.scalar(
        select(func.count()).select_from(MedicalRecord).where(MedicalRecord.record_type == "prescription")
    ) or 0
    recs = (
        await db.scalars(
            select(MedicalRecord)
            .where(MedicalRecord.record_type == "prescription")
            .order_by(MedicalRecord.visit_date.desc(), MedicalRecord.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    pts = {p.id: p for p in (await db.scalars(select(Patient))).all()}
    users = {u.id: u for u in (await db.scalars(select(User).where(User.role == "patient"))).all()}
    docs = {d.id: d.name_en for d in (await db.scalars(select(Doctor))).all()}

    items = []
    for r in recs:
        p = pts.get(r.patient_id)
        u = users.get(p.user_id) if p else None
        items.append(
            {
                "id": r.id,
                "patient_id": r.patient_id,
                "patient_code": p.patient_code if p else "",
                "patient_name": u.name if u else "Unknown",
                "doctor_name": docs.get(r.doctor_id or "", "Sampoorna Physician"),
                "title": r.title,
                "summary": decrypt_text(r.summary_enc) or "",
                "visit_date": r.visit_date.isoformat(),
                "file_size_bytes": r.file_size_bytes,
            }
        )
    return {"items": items, "total": total, "page": page, "page_size": page_size}


@router.post("/prescriptions", status_code=status.HTTP_201_CREATED)
async def issue_doctor_prescription(
    payload: PrescriptionIssueIn,
    request: Request,
    staff: User = Depends(require_roles("admin", "doctor")),
    db: AsyncSession = Depends(get_db),
):
    reject_nosql_operators(payload.model_dump())
    patient = await db.scalar(select(Patient).where(Patient.id == payload.patient_id))
    if not patient:
        raise HTTPException(status_code=404, detail={"code": "PATIENT_NOT_FOUND", "message": "Patient not found."})

    patient_user = await db.scalar(select(User).where(User.id == patient.user_id))
    patient_name = patient_user.name if patient_user else "Patient"

    appt_ref: str | None = None
    appt_doctor_id: str | None = None
    if payload.appointment_id:
        appt = await db.scalar(select(Appointment).where(Appointment.id == payload.appointment_id))
        if not appt:
            raise HTTPException(status_code=404, detail={"code": "APPOINTMENT_NOT_FOUND", "message": "Appointment not found."})
        if appt.patient_id != patient.id:
            raise HTTPException(status_code=400, detail={"code": "APPOINTMENT_MISMATCH", "message": "Selected appointment does not belong to this patient."})
        appt_ref = appt.reference_code
        appt_doctor_id = appt.doctor_id

    doctor_doc = await db.scalar(select(Doctor).where(Doctor.user_id == staff.id))
    if not doctor_doc and appt_doctor_id:
        doctor_doc = await db.scalar(select(Doctor).where(Doctor.id == appt_doctor_id))

    settings = get_settings()
    doctor_name = doctor_doc.name_en if doctor_doc else staff.name
    doctor_credentials = doctor_doc.credentials if doctor_doc else "Ayurvedic Dermatology Consultant"
    doctor_reg_no = doctor_doc.registration_no if doctor_doc else None
    visit_dt = payload.visit_date or utc_now()

    meds = [
        {
            "name": m.name.strip(),
            "dosage": m.dosage.strip(),
            "timing": m.timing.strip(),
            "duration": m.duration.strip(),
        }
        for m in payload.medicines
    ]
    ext_therapy = payload.external_therapy.strip() if payload.external_therapy else None
    pathya = payload.pathya_advice.strip() if payload.pathya_advice else None
    follow_up = payload.follow_up_date.strip() if payload.follow_up_date else None
    notes = payload.doctor_notes.strip() if payload.doctor_notes else None

    pdf_bytes = build_prescription_pdf_bytes(
        clinic_name=settings.clinic_name,
        clinic_email=settings.email_from,
        doctor_name=doctor_name,
        doctor_credentials=doctor_credentials,
        doctor_reg_no=doctor_reg_no,
        patient_name=patient_name,
        patient_code=patient.patient_code,
        visit_date=visit_dt,
        diagnosis=payload.diagnosis.strip(),
        medicines=meds,
        external_therapy=ext_therapy,
        pathya_advice=pathya,
        follow_up_date=follow_up,
        doctor_notes=notes,
        appointment_ref=appt_ref,
    )
    file_key, size_bytes, checksum = save_encrypted_system_bytes(pdf_bytes, ext=".pdf")
    summary_text = format_prescription_summary(
        medicines=meds,
        external_therapy=ext_therapy,
        pathya_advice=pathya,
        follow_up_date=follow_up,
    )

    rec = MedicalRecord(
        patient_id=patient.id,
        doctor_id=doctor_doc.id if doctor_doc else None,
        appointment_id=payload.appointment_id,
        record_type="prescription",
        title=payload.diagnosis.strip(),
        summary_enc=encrypt_text(summary_text) or "",
        file_key=file_key,
        mime_type="application/pdf",
        file_size_bytes=size_bytes,
        sha256_checksum=checksum,
        visit_date=visit_dt,
    )
    db.add(rec)

    if payload.notify_patient_message:
        db.add(
            Message(
                patient_id=patient.id,
                sender_user_id=staff.id,
                sender_role="doctor" if doctor_doc else staff.role,
                doctor_id=doctor_doc.id if doctor_doc else None,
                subject=f"New Prescription: {payload.diagnosis.strip()}"[:190],
                body_enc=encrypt_text(
                    f"Issued by {doctor_name}. {summary_text}"
                    + (f" Notes: {notes}" if notes else "")
                )
                or "",
            )
        )

    await db.commit()
    await db.refresh(rec)
    await write_audit_log(
        "DOCTOR_PRESCRIPTION_ISSUED",
        "medical_record",
        rec.id,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        metadata={"patient_code": patient.patient_code, "medicine_count": len(meds)},
        db=db,
    )
    await google_sheets_service.sync_patients_info_tab()
    return {
        "record_id": rec.id,
        "patient_id": patient.id,
        "patient_code": patient.patient_code,
        "patient_name": patient_name,
        "doctor_name": doctor_name,
        "title": rec.title,
        "summary": summary_text,
        "visit_date": rec.visit_date.isoformat(),
    }


@router.get("/audit-logs")
async def list_audit_logs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
    _: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
):
    total = await db.scalar(select(func.count()).select_from(AuditLog)) or 0
    logs = (
        await db.scalars(
            select(AuditLog)
            .order_by(AuditLog.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    return {"items": [x.to_dict() for x in logs], "total": total, "page": page, "page_size": page_size}


@router.get("/sheets/status")
async def get_sheets_status(
    _: User = Depends(require_roles("admin", "receptionist", "doctor")),
):
    settings = get_settings()
    return {
        "mode": settings.google_sheets_mode,
        "owner_email": settings.google_sheets_owner_email,
        "spreadsheet_id": settings.google_sheets_spreadsheet_id,
        "spreadsheet_configured": bool(settings.google_sheets_spreadsheet_id or settings.google_sheets_webhook_url),
        "tabs": list(TAB_HEADERS.keys()),
        "mock_row_counts": {k: len(v) for k, v in google_sheets_service.mock_tabs.items()},
    }


@router.post("/sheets/sync")
async def sync_all_to_google_sheets(
    request: Request,
    staff: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
):
    counts = await google_sheets_service.sync_all_clinic_data()
    await write_audit_log(
        "ADMIN_SHEETS_SYNC",
        "google_sheets",
        None,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        metadata=counts,
        db=db,
    )
    return {"synced": True, "counts": counts}


@router.get("/sheets/export/{tab}")
async def export_sheet_tab_csv(
    tab: str,
    request: Request,
    staff: User = Depends(require_roles("admin", "receptionist")),
    db: AsyncSession = Depends(get_db),
):
    try:
        csv_text = await google_sheets_service.export_tab_csv(tab)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail={"code": "INVALID_TAB", "message": str(exc)}) from exc

    await write_audit_log(
        "ADMIN_SHEETS_EXPORT_CSV",
        "google_sheets",
        tab,
        actor_user_id=staff.id,
        actor_role=staff.role,
        request=request,
        db=db,
    )
    safe_tab = tab.lower()
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="sampoorna-{safe_tab}.csv"'},
    )
