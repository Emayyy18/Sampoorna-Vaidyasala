from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from pydantic import BaseModel
from pydantic import Field as PydanticField
from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    TypeDecorator,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def utc_now() -> datetime:
    return datetime.now(UTC)


def new_uuid() -> str:
    return str(uuid4())


class TZDateTime(TypeDecorator):
    """Stores UTC timestamps and normalizes naive SQLite reads back to UTC-aware datetimes."""

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: Any) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)

    def process_result_value(self, value: datetime | None, dialect: Any) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)


class Base(DeclarativeBase):
    def to_dict(self) -> dict[str, Any]:
        out: dict[str, Any] = {}
        for col in self.__table__.columns:
            val = getattr(self, col.name)
            if isinstance(val, datetime):
                out[col.name] = val.isoformat()
            else:
                out[col.name] = val
        return out


class TreatmentFAQ(BaseModel):
    question: str
    answer: str


class TreatmentTranslation(BaseModel):
    title: str
    subtitle: str
    overview: str
    symptoms: list[str] = PydanticField(default_factory=list)
    causes: list[str] = PydanticField(default_factory=list)
    options: list[str] = PydanticField(default_factory=list)
    duration: str
    faqs: list[TreatmentFAQ] = PydanticField(default_factory=list)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("role IN ('patient', 'receptionist', 'doctor', 'admin')", name="ck_users_role"),
        Index("idx_users_role", "role"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="patient")
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True, unique=True)
    phone: Mapped[str] = mapped_column(String(32), nullable=False, unique=True)
    password_hash: Mapped[str | None] = mapped_column(Text, nullable=True)
    totp_secret_enc: Mapped[str | None] = mapped_column(Text, nullable=True)
    totp_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    failed_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(TZDateTime(), nullable=True)
    deleted_at: Mapped[datetime | None] = mapped_column(TZDateTime(), nullable=True)
    created_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)


class Patient(Base):
    __tablename__ = "patients"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    patient_code: Mapped[str] = mapped_column(String(32), nullable=False, unique=True)
    dob_enc: Mapped[str | None] = mapped_column(Text, nullable=True)
    gender: Mapped[str | None] = mapped_column(String(32), nullable=True)
    preferred_language: Mapped[str] = mapped_column(String(8), nullable=False, default="en")
    emergency_contact_enc: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)


class Location(Base):
    __tablename__ = "locations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    slug: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)
    name_en: Mapped[str] = mapped_column(String(200), nullable=False)
    name_ta: Mapped[str] = mapped_column(String(240), nullable=False)
    address_en: Mapped[str] = mapped_column(Text, nullable=False)
    address_ta: Mapped[str] = mapped_column(Text, nullable=False)
    phone: Mapped[str] = mapped_column(String(64), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    hours_en: Mapped[str] = mapped_column(String(160), nullable=False)
    hours_ta: Mapped[str] = mapped_column(String(200), nullable=False)
    maps_url: Mapped[str] = mapped_column(Text, nullable=False)
    maps_embed_url: Mapped[str] = mapped_column(Text, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class Doctor(Base):
    __tablename__ = "doctors"
    __table_args__ = (Index("idx_doctors_location", "location_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    location_id: Mapped[str] = mapped_column(ForeignKey("locations.id", ondelete="RESTRICT"), nullable=False)
    slug: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    name_en: Mapped[str] = mapped_column(String(200), nullable=False)
    name_ta: Mapped[str] = mapped_column(String(240), nullable=False)
    credentials: Mapped[str] = mapped_column(String(240), nullable=False)
    registration_no: Mapped[str | None] = mapped_column(String(80), nullable=True)
    specialty_en: Mapped[str] = mapped_column(String(240), nullable=False)
    specialty_ta: Mapped[str] = mapped_column(String(240), nullable=False)
    bio_en: Mapped[str] = mapped_column(Text, nullable=False)
    bio_ta: Mapped[str] = mapped_column(Text, nullable=False)
    experience_years: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    languages: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=lambda: ["en", "ta"])
    expertise: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    timings_label: Mapped[str] = mapped_column(
        String(200), nullable=False, default="Mon – Sun · 9:00 AM – 8:00 PM"
    )
    photo_url: Mapped[str] = mapped_column(
        String(300), nullable=False, default="/images/clinic/ayurvedic-herbs.jpg"
    )
    consultation_fee_inr: Mapped[int] = mapped_column(Integer, nullable=False, default=500)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class Treatment(Base):
    __tablename__ = "treatments"
    __table_args__ = (
        CheckConstraint(
            "category IN ('white_patch_vitiligo', 'chronic_skin', 'hair_scalp', 'pigmentation_acne')",
            name="ck_treatments_category",
        ),
        Index("idx_treatments_cat", "category", "display_order"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    slug: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    icon_key: Mapped[str] = mapped_column(String(60), nullable=False, default="vitiligo")
    image_url: Mapped[str] = mapped_column(
        String(300), nullable=False, default="/images/clinic/ayurvedic-herbs.jpg"
    )
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    translations: Mapped[dict[str, dict[str, Any]]] = mapped_column(JSON, nullable=False, default=dict)
    is_published: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)


class DoctorSchedule(Base):
    __tablename__ = "doctor_schedules"
    __table_args__ = (Index("idx_sched_doc_day", "doctor_id", "day_of_week"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    doctor_id: Mapped[str] = mapped_column(ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False)
    location_id: Mapped[str] = mapped_column(ForeignKey("locations.id", ondelete="CASCADE"), nullable=False)
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)
    start_time: Mapped[str] = mapped_column(String(10), nullable=False)
    end_time: Mapped[str] = mapped_column(String(10), nullable=False)
    slot_duration_mins: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    supports_online: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    supports_in_clinic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class Appointment(Base):
    __tablename__ = "appointments"
    __table_args__ = (
        CheckConstraint("mode IN ('in_clinic', 'online')", name="ck_appt_mode"),
        CheckConstraint(
            "status IN ('confirmed', 'completed', 'cancelled', 'rescheduled', 'no_show')",
            name="ck_appt_status",
        ),
        Index("idx_appt_patient", "patient_id", "slot_start"),
        Index(
            "uq_doctor_active_slot",
            "doctor_id",
            "slot_start",
            unique=True,
            sqlite_where=text("status IN ('confirmed', 'rescheduled')"),
            postgresql_where=text("status IN ('confirmed', 'rescheduled')"),
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    reference_code: Mapped[str] = mapped_column(String(40), nullable=False, unique=True)
    patient_id: Mapped[str | None] = mapped_column(
        ForeignKey("patients.id", ondelete="SET NULL"), nullable=True
    )
    doctor_id: Mapped[str] = mapped_column(ForeignKey("doctors.id", ondelete="RESTRICT"), nullable=False)
    location_id: Mapped[str] = mapped_column(
        ForeignKey("locations.id", ondelete="RESTRICT"), nullable=False
    )
    treatment_id: Mapped[str | None] = mapped_column(
        ForeignKey("treatments.id", ondelete="SET NULL"), nullable=True
    )
    mode: Mapped[str] = mapped_column(String(20), nullable=False, default="in_clinic")
    slot_start: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False)
    slot_end: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="confirmed")
    patient_name: Mapped[str] = mapped_column(String(200), nullable=False)
    patient_phone: Mapped[str] = mapped_column(String(32), nullable=False)
    patient_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    notes_enc: Mapped[str | None] = mapped_column(Text, nullable=True)
    meeting_link: Mapped[str | None] = mapped_column(Text, nullable=True)
    manage_token_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    idempotency_key: Mapped[str | None] = mapped_column(String(128), nullable=True, unique=True)
    created_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)


class CallbackRequest(Base):
    __tablename__ = "callback_requests"
    __table_args__ = (Index("idx_cb_status_created", "status", "created_at"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    phone: Mapped[str] = mapped_column(String(32), nullable=False)
    preferred_location_id: Mapped[str | None] = mapped_column(
        ForeignKey("locations.id", ondelete="SET NULL"), nullable=True
    )
    preferred_location_slug: Mapped[str | None] = mapped_column(String(80), nullable=True)
    condition_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="new")
    assigned_to: Mapped[str | None] = mapped_column(String(36), nullable=True)
    source_ip_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    created_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)


class MedicalRecord(Base):
    __tablename__ = "medical_records"
    __table_args__ = (Index("idx_records_patient", "patient_id", "visit_date"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    patient_id: Mapped[str] = mapped_column(ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    doctor_id: Mapped[str | None] = mapped_column(
        ForeignKey("doctors.id", ondelete="SET NULL"), nullable=True
    )
    appointment_id: Mapped[str | None] = mapped_column(
        ForeignKey("appointments.id", ondelete="SET NULL"), nullable=True
    )
    record_type: Mapped[str] = mapped_column(String(24), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    summary_enc: Mapped[str] = mapped_column(Text, nullable=False)
    file_key: Mapped[str] = mapped_column(String(300), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(80), nullable=False, default="application/pdf")
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    sha256_checksum: Mapped[str] = mapped_column(String(128), nullable=False, default="")
    visit_date: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False)
    created_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)


class Message(Base):
    __tablename__ = "messages"
    __table_args__ = (Index("idx_messages_patient", "patient_id", "created_at"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    patient_id: Mapped[str] = mapped_column(ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    sender_user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    sender_role: Mapped[str] = mapped_column(String(20), nullable=False, default="patient")
    doctor_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    subject: Mapped[str] = mapped_column(String(200), nullable=False)
    body_enc: Mapped[str] = mapped_column(Text, nullable=False)
    attachment_key: Mapped[str | None] = mapped_column(String(300), nullable=True)
    attachment_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    attachment_mime: Mapped[str | None] = mapped_column(String(80), nullable=True)
    attachment_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    __table_args__ = (
        Index("idx_refresh_family", "family_id"),
        Index("idx_refresh_expires", "expires_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    token_hash: Mapped[str] = mapped_column(String(128), nullable=False, unique=True)
    family_id: Mapped[str] = mapped_column(String(36), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(TZDateTime(), nullable=True)
    replaced_by_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    ip_hash: Mapped[str] = mapped_column(String(128), nullable=False, default="")
    user_agent: Mapped[str] = mapped_column(String(250), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    __table_args__ = (
        Index("idx_audit_created", "created_at"),
        Index("idx_audit_actor", "actor_user_id", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    actor_user_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    actor_role: Mapped[str] = mapped_column(String(30), nullable=False, default="anonymous")
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(60), nullable=False)
    resource_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="success")
    ip_address: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    user_agent: Mapped[str] = mapped_column(String(250), nullable=False, default="")
    request_id: Mapped[str] = mapped_column(String(64), nullable=False, default="-")
    meta_json: Mapped[dict[str, Any]] = mapped_column("metadata", JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "actor_user_id": self.actor_user_id,
            "actor_role": self.actor_role,
            "action": self.action,
            "resource_type": self.resource_type,
            "resource_id": self.resource_id,
            "status": self.status,
            "ip_address": self.ip_address,
            "user_agent": self.user_agent,
            "request_id": self.request_id,
            "metadata": self.meta_json,
            "created_at": self.created_at.isoformat(),
        }


class Consent(Base):
    __tablename__ = "consents"
    __table_args__ = (Index("idx_consents_user", "user_id", "recorded_at"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    session_ref: Mapped[str | None] = mapped_column(String(80), nullable=True)
    consent_type: Mapped[str] = mapped_column(String(40), nullable=False)
    granted: Mapped[bool] = mapped_column(Boolean, nullable=False)
    policy_version: Mapped[str] = mapped_column(String(40), nullable=False, default="2026-12-v1")
    ip_address: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    user_agent: Mapped[str] = mapped_column(String(250), nullable=False, default="")
    recorded_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)


class SchemaMigration(Base):
    __tablename__ = "_schema_migrations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    version: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    applied_at: Mapped[datetime] = mapped_column(TZDateTime(), nullable=False, default=utc_now)


ALL_MODELS = [
    User,
    Patient,
    Location,
    Doctor,
    Treatment,
    DoctorSchedule,
    Appointment,
    CallbackRequest,
    MedicalRecord,
    Message,
    RefreshToken,
    AuditLog,
    Consent,
    SchemaMigration,
]
