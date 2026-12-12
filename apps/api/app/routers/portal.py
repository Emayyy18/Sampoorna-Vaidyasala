from __future__ import annotations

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
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.sql import Consent, Doctor, MedicalRecord, Message, Patient, User, utc_now
from app.schemas.api import ProfileUpdateIn
from app.security.crypto import (
    create_signed_download_token,
    decrypt_text,
    encrypt_text,
    mask_email,
    mask_phone,
    verify_signed_download_token,
)
from app.security.rate_limit import get_client_ip
from app.security.rbac import get_current_patient
from app.services.audit import write_audit_log
from app.services.dpdp import erase_patient_account, export_patient_data
from app.services.google_sheets import google_sheets_service
from app.services.storage import read_decrypted_file, save_encrypted_upload

router = APIRouter(tags=["portal"])


@router.get("/me")
async def get_profile(
    ctx: tuple[User, Patient] = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    user, patient = ctx
    consents = (
        await db.scalars(
            select(Consent)
            .where(Consent.user_id == user.id)
            .order_by(Consent.recorded_at.desc())
        )
    ).all()
    latest_wa = next((c.granted for c in consents if c.consent_type == "whatsapp_updates"), True)
    return {
        "id": user.id,
        "name": user.name,
        "phone": mask_phone(user.phone),
        "email": mask_email(user.email),
        "patient_code": patient.patient_code,
        "gender": patient.gender,
        "dob": decrypt_text(patient.dob_enc),
        "preferred_language": patient.preferred_language,
        "consent_whatsapp_updates": latest_wa,
    }


@router.patch("/me")
async def update_profile(
    payload: ProfileUpdateIn,
    request: Request,
    ctx: tuple[User, Patient] = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    user, patient = ctx
    if payload.name is not None:
        user.name = payload.name.strip()
    if payload.email is not None:
        user.email = payload.email.lower()
    user.updated_at = utc_now()

    if payload.preferred_language is not None:
        patient.preferred_language = payload.preferred_language
    if payload.gender is not None:
        patient.gender = payload.gender
    if payload.dob is not None:
        patient.dob_enc = encrypt_text(payload.dob)

    if payload.consent_whatsapp_updates is not None:
        db.add(
            Consent(
                user_id=user.id,
                consent_type="whatsapp_updates",
                granted=payload.consent_whatsapp_updates,
                ip_address=get_client_ip(request),
                user_agent=request.headers.get("user-agent", "")[:200],
            )
        )

    await db.commit()
    await write_audit_log(
        "PROFILE_UPDATED",
        "patient",
        patient.id,
        actor_user_id=user.id,
        actor_role=user.role,
        request=request,
        db=db,
    )
    await google_sheets_service.sync_patients_info_tab()
    return {"message": "Profile updated successfully."}


@router.get("/me/records")
async def list_medical_records(
    request: Request,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: tuple[User, Patient] = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    user, patient = ctx
    total = await db.scalar(
        select(func.count()).select_from(MedicalRecord).where(MedicalRecord.patient_id == patient.id)
    ) or 0
    records = (
        await db.scalars(
            select(MedicalRecord)
            .where(MedicalRecord.patient_id == patient.id)
            .order_by(MedicalRecord.visit_date.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    doctors = {d.id: d.name_en for d in (await db.scalars(select(Doctor))).all()}
    await write_audit_log(
        "MEDICAL_RECORDS_LISTED",
        "medical_record",
        patient.id,
        actor_user_id=user.id,
        actor_role=user.role,
        request=request,
        db=db,
    )

    return {
        "items": [
            {
                "id": r.id,
                "record_type": r.record_type,
                "title": r.title,
                "summary": decrypt_text(r.summary_enc),
                "doctor_name": doctors.get(r.doctor_id or ""),
                "mime_type": r.mime_type,
                "file_size_bytes": r.file_size_bytes,
                "visit_date": r.visit_date.isoformat(),
            }
            for r in records
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/me/records/{record_id}/download")
async def get_record_download_url(
    record_id: str,
    request: Request,
    ctx: tuple[User, Patient] = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    user, patient = ctx
    record = await db.scalar(select(MedicalRecord).where(MedicalRecord.id == record_id))
    if not record or record.patient_id != patient.id:
        await write_audit_log(
            "IDOR_RECORD_ACCESS_DENIED",
            "medical_record",
            record_id,
            actor_user_id=user.id,
            actor_role=user.role,
            status="denied",
            request=request,
            db=db,
        )
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "Access denied."})

    token = create_signed_download_token(record.id, user.id, ttl_seconds=60)
    await write_audit_log(
        "RECORD_DOWNLOAD_URL_ISSUED",
        "medical_record",
        record.id,
        actor_user_id=user.id,
        actor_role=user.role,
        request=request,
        db=db,
    )
    return {
        "signed_url": f"/api/v1/files/signed/{token}",
        "expires_in_seconds": 60,
    }


@router.get("/files/signed/{token}")
async def download_signed_file(
    token: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    payload = verify_signed_download_token(token)
    if not payload:
        raise HTTPException(status_code=403, detail={"code": "INVALID_SIGNED_URL", "message": "Download link expired or invalid."})

    record = await db.scalar(select(MedicalRecord).where(MedicalRecord.id == payload["rid"]))
    if not record:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Document not found."})

    raw_bytes = read_decrypted_file(record.file_key)
    await write_audit_log(
        "RECORD_DOWNLOADED",
        "medical_record",
        record.id,
        actor_user_id=payload.get("uid"),
        actor_role="patient",
        request=request,
        db=db,
    )
    ext = "pdf" if record.mime_type == "application/pdf" else "png"
    safe_filename = f"{record.record_type}-{record.id[:8]}.{ext}"
    return Response(
        content=raw_bytes,
        media_type=record.mime_type,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_filename}"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/me/messages")
async def list_messages(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: tuple[User, Patient] = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    _, patient = ctx
    total = await db.scalar(
        select(func.count()).select_from(Message).where(Message.patient_id == patient.id)
    ) or 0
    msgs = (
        await db.scalars(
            select(Message)
            .where(Message.patient_id == patient.id)
            .order_by(Message.created_at.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    return {
        "items": [
            {
                "id": m.id,
                "sender_role": m.sender_role,
                "doctor_id": m.doctor_id,
                "subject": m.subject,
                "body": decrypt_text(m.body_enc),
                "attachment_name": m.attachment_name,
                "attachment_size": m.attachment_size,
                "created_at": m.created_at.isoformat(),
            }
            for m in msgs
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/me/messages", status_code=status.HTTP_201_CREATED)
async def send_message_to_doctor(
    request: Request,
    subject: str = Form(..., min_length=2, max_length=160),
    body: str = Form(..., min_length=2, max_length=3000),
    doctor_id: str | None = Form(default=None),
    attachment: UploadFile | None = File(default=None),
    ctx: tuple[User, Patient] = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    user, patient = ctx
    att_key = att_mime = att_name = None
    att_size = None
    if attachment and attachment.filename:
        att_key, att_mime, att_size, _ = await save_encrypted_upload(attachment)
        att_name = attachment.filename[:120]

    msg = Message(
        patient_id=patient.id,
        sender_user_id=user.id,
        sender_role="patient",
        doctor_id=doctor_id,
        subject=subject.strip(),
        body_enc=encrypt_text(body.strip()) or "",
        attachment_key=att_key,
        attachment_name=att_name,
        attachment_mime=att_mime,
        attachment_size=att_size,
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)
    await write_audit_log(
        "PATIENT_MESSAGE_SENT",
        "message",
        msg.id,
        actor_user_id=user.id,
        actor_role=user.role,
        request=request,
        db=db,
    )
    return {
        "id": msg.id,
        "subject": msg.subject,
        "attachment_name": msg.attachment_name,
        "created_at": msg.created_at.isoformat(),
    }


@router.get("/me/export")
async def dpdp_export_data(
    request: Request,
    ctx: tuple[User, Patient] = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    user, patient = ctx
    data = await export_patient_data(db, user, patient)
    await write_audit_log(
        "DPDP_DATA_EXPORTED",
        "patient",
        patient.id,
        actor_user_id=user.id,
        actor_role=user.role,
        request=request,
        db=db,
    )
    return data


@router.delete("/me")
async def dpdp_delete_account(
    request: Request,
    ctx: tuple[User, Patient] = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    user, patient = ctx
    await erase_patient_account(db, user, patient)
    await write_audit_log(
        "DPDP_ACCOUNT_ERASED",
        "patient",
        patient.id,
        actor_user_id=user.id,
        actor_role=user.role,
        request=request,
        db=db,
    )
    await google_sheets_service.sync_patients_info_tab()
    return {"message": "Your personal account has been anonymized and deleted per DPDP rights."}
