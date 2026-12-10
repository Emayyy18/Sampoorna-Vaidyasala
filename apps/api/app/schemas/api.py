from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, EmailStr, Field


class ErrorResponse(BaseModel):
    code: str
    message: str
    details: dict[str, Any] | None = None
    request_id: str = "-"


class PaginatedResponse(BaseModel):
    items: list[Any]
    total: int
    page: int
    page_size: int


# --- Auth ---
class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=20)
    email: EmailStr | None = None
    password: str = Field(min_length=8, max_length=128)
    preferred_language: Literal["en", "ta"] = "en"
    consent_dpdp: bool
    website_url: str | None = None
    captcha_token: str | None = None


class LoginIn(BaseModel):
    identifier: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    totp_code: str | None = Field(default=None, max_length=10)


class AuthTokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: dict[str, Any]


# --- Callbacks ---
class CallbackIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=20)
    preferred_location_slug: str | None = Field(default="gudiyattam", max_length=60)
    condition_note: str | None = Field(default=None, max_length=400)
    website_url: str | None = None
    captcha_token: str | None = None


# --- Appointments ---
class AppointmentCreateIn(BaseModel):
    location_slug: str = Field(min_length=2, max_length=60)
    doctor_id: str = Field(min_length=4, max_length=64)
    treatment_slug: str | None = Field(default=None, max_length=100)
    mode: Literal["in_clinic", "online"] = "in_clinic"
    slot_start: datetime
    patient_name: str = Field(min_length=2, max_length=120)
    patient_phone: str = Field(min_length=10, max_length=20)
    patient_email: EmailStr | None = None
    notes: str | None = Field(default=None, max_length=1000)
    consent_medical: bool
    website_url: str | None = None
    captcha_token: str | None = None


class AppointmentRescheduleIn(BaseModel):
    slot_start: datetime
    manage_token: str | None = None


# --- Patient Portal ---
class ProfileUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None
    preferred_language: Literal["en", "ta"] | None = None
    gender: Literal["male", "female", "other", "prefer_not_to_say"] | None = None
    dob: str | None = Field(default=None, max_length=20)
    consent_whatsapp_updates: bool | None = None


class MessageCreateIn(BaseModel):
    subject: str = Field(min_length=2, max_length=160)
    body: str = Field(min_length=2, max_length=3000)
    doctor_id: str | None = None


# --- Admin ---
class TreatmentUpsertIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=100)
    category: Literal["white_patch_vitiligo", "chronic_skin", "hair_scalp", "pigmentation_acne"]
    icon_key: str = Field(default="vitiligo", max_length=40)
    image_url: str = Field(default="/images/clinic/ayurvedic-herbs.jpg", max_length=300)
    is_featured: bool = False
    display_order: int = 0
    is_published: bool = True
    translations: dict[str, dict[str, Any]]


class DoctorUpsertIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=100)
    location_id: str
    name_en: str = Field(min_length=2, max_length=120)
    name_ta: str = Field(min_length=2, max_length=120)
    credentials: str = Field(min_length=2, max_length=160)
    registration_no: str | None = None
    specialty_en: str = Field(min_length=2, max_length=160)
    specialty_ta: str = Field(min_length=2, max_length=160)
    bio_en: str = Field(min_length=10, max_length=2000)
    bio_ta: str = Field(min_length=10, max_length=2000)
    experience_years: int = Field(ge=0, le=80)
    languages: list[str] = Field(default_factory=lambda: ["en", "ta"])
    photo_url: str = "/images/clinic/ayurvedic-herbs.jpg"
    consultation_fee_inr: int = Field(ge=0, le=50000)
    is_active: bool = True


class ScheduleCreateIn(BaseModel):
    doctor_id: str
    location_id: str
    day_of_week: int = Field(ge=0, le=6)
    start_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    end_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    slot_duration_mins: int = Field(default=20, ge=10, le=120)
    supports_online: bool = True
    supports_in_clinic: bool = True
    is_active: bool = True


class CallbackStatusPatchIn(BaseModel):
    status: Literal["new", "called", "closed"]


class AppointmentStatusPatchIn(BaseModel):
    status: Literal["confirmed", "completed", "cancelled", "rescheduled", "no_show"]


class LocationUpsertIn(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]+$", max_length=60)
    name_en: str
    name_ta: str
    address_en: str
    address_ta: str
    phone: str
    email: EmailStr
    hours_en: str
    hours_ta: str
    maps_url: str
    maps_embed_url: str
    is_active: bool = True


class PrescriptionMedicineItem(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    dosage: str = Field(min_length=1, max_length=80)
    timing: str = Field(min_length=1, max_length=120)
    duration: str = Field(min_length=1, max_length=60)


class PrescriptionIssueIn(BaseModel):
    patient_id: str = Field(min_length=1, max_length=64)
    appointment_id: str | None = Field(default=None, max_length=64)
    diagnosis: str = Field(min_length=2, max_length=160)
    medicines: list[PrescriptionMedicineItem] = Field(min_length=1, max_length=20)
    external_therapy: str | None = Field(default=None, max_length=600)
    pathya_advice: str | None = Field(default=None, max_length=1000)
    follow_up_date: str | None = Field(default=None, max_length=40)
    doctor_notes: str | None = Field(default=None, max_length=1000)
    visit_date: datetime | None = None
    notify_patient_message: bool = True
