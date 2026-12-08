from __future__ import annotations

from typing import Any

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.sql import (
    Appointment,
    Consent,
    MedicalRecord,
    Message,
    Patient,
    RefreshToken,
    User,
    utc_now,
)
from app.security.crypto import decrypt_text


async def export_patient_data(db: AsyncSession, user: User, patient: Patient) -> dict[str, Any]:
    appointments = (
        await db.scalars(select(Appointment).where(Appointment.patient_id == patient.id))
    ).all()
    records = (
        await db.scalars(select(MedicalRecord).where(MedicalRecord.patient_id == patient.id))
    ).all()
    messages = (
        await db.scalars(select(Message).where(Message.patient_id == patient.id))
    ).all()
    consents = (
        await db.scalars(select(Consent).where(Consent.user_id == user.id))
    ).all()

    return {
        "exported_at": utc_now().isoformat(),
        "account": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "phone": user.phone,
            "patient_code": patient.patient_code,
            "gender": patient.gender,
            "preferred_language": patient.preferred_language,
            "dob": decrypt_text(patient.dob_enc),
        },
        "appointments": [
            {
                "reference_code": a.reference_code,
                "mode": a.mode,
                "slot_start": a.slot_start.isoformat(),
                "status": a.status,
                "notes": decrypt_text(a.notes_enc),
            }
            for a in appointments
        ],
        "medical_records": [
            {
                "id": r.id,
                "type": r.record_type,
                "title": r.title,
                "visit_date": r.visit_date.isoformat(),
                "summary": decrypt_text(r.summary_enc),
            }
            for r in records
        ],
        "messages": [
            {
                "id": m.id,
                "subject": m.subject,
                "body": decrypt_text(m.body_enc),
                "created_at": m.created_at.isoformat(),
            }
            for m in messages
        ],
        "consents": [
            {
                "consent_type": c.consent_type,
                "granted": c.granted,
                "policy_version": c.policy_version,
                "recorded_at": c.recorded_at.isoformat(),
            }
            for c in consents
        ],
    }


async def erase_patient_account(db: AsyncSession, user: User, patient: Patient) -> None:
    """DPDP Act Right to Erasure: revoke tokens, deactivate & anonymize PII."""
    now = utc_now()
    await db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )

    user.name = f"Deleted Patient ({patient.patient_code})"
    user.email = None
    user.phone = f"deleted-{user.id[:12]}"
    user.password_hash = None
    user.totp_secret_enc = None
    user.totp_enabled = False
    user.is_active = False
    user.deleted_at = now
    user.updated_at = now

    patient.dob_enc = None
    patient.emergency_contact_enc = None
    await db.commit()
