from __future__ import annotations

import csv
import hashlib
import hmac
import io
import json
import time
from datetime import UTC, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import httpx
import jwt
from sqlalchemy import select

from app.core.config import get_settings
from app.core.database import db_session
from app.core.logging import logger
from app.models.sql import (
    Appointment,
    CallbackRequest,
    Consent,
    Doctor,
    Location,
    MedicalRecord,
    Patient,
    Treatment,
    User,
)

IST = timezone(timedelta(hours=5, minutes=30), name="IST")

TAB_HEADERS: dict[str, list[str]] = {
    "Patients": [
        "Patient Code",
        "Registered IST",
        "Patient Name",
        "Phone",
        "Email",
        "Gender",
        "Language",
        "WhatsApp Updates",
        "Account Status",
        "Total Appointments",
        "Last Appointment IST",
        "Consulting Doctor",
        "Latest Prescription / Record",
    ],
    "Callbacks": ["ID", "Created IST", "Name", "Phone", "Location", "Condition Note", "Status"],
    "Appointments": [
        "Reference",
        "Updated IST",
        "Patient Name",
        "Phone",
        "Email",
        "Doctor",
        "Location",
        "Treatment",
        "Mode",
        "Slot IST",
        "Status",
    ],
    "Doctors": ["Slug", "Name (EN)", "Name (TA)", "Credentials", "Reg No", "Specialty", "Experience Yrs", "Fee INR"],
    "Treatments": ["Slug", "Category", "Title (EN)", "Title (TA)", "Duration (EN)", "Featured"],
    "Locations": ["Slug", "Name (EN)", "Address (EN)", "Phone", "Hours (EN)", "Maps URL"],
}


def _fmt_ist(dt: datetime) -> str:
    aware = dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt
    return aware.astimezone(IST).strftime("%Y-%m-%d %H:%M IST")


class GoogleSheetsService:
    """Syncs clinic form submissions & catalog data to Google Sheets (Service Account, Apps Script Webhook, or local dev mock)."""

    def __init__(self) -> None:
        self.mock_tabs: dict[str, list[list[str]]] = {tab: [] for tab in TAB_HEADERS}
        self._cached_sa_token: str | None = None
        self._cached_sa_exp: float = 0.0

    def reset_mock(self) -> None:
        for tab in self.mock_tabs:
            self.mock_tabs[tab].clear()

    def _mirror_dir(self) -> Path:
        root = Path(get_settings().private_storage_dir).resolve() / "sheets_mirror"
        root.mkdir(parents=True, exist_ok=True)
        return root

    def _load_service_account(self) -> dict[str, Any]:
        raw = get_settings().google_service_account_json.strip()
        if not raw:
            raise ValueError("GOOGLE_SERVICE_ACCOUNT_JSON is not configured.")
        if raw.startswith("{"):
            return dict(json.loads(raw))
        return dict(json.loads(Path(raw).read_text(encoding="utf-8")))

    async def _get_google_access_token(self) -> str:
        now = time.time()
        if self._cached_sa_token and now < self._cached_sa_exp - 60:
            return self._cached_sa_token

        sa = self._load_service_account()
        iat = int(now)
        exp = iat + 3600
        assertion = jwt.encode(
            {
                "iss": sa["client_email"],
                "scope": "https://www.googleapis.com/auth/spreadsheets",
                "aud": "https://oauth2.googleapis.com/token",
                "iat": iat,
                "exp": exp,
            },
            sa["private_key"],
            algorithm="RS256",
        )
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
                    "assertion": assertion,
                },
            )
            resp.raise_for_status()
            token_data = resp.json()
        self._cached_sa_token = str(token_data["access_token"])
        self._cached_sa_exp = now + int(token_data.get("expires_in", 3600))
        return self._cached_sa_token

    async def append_row(self, tab: str, row: list[str]) -> bool:
        settings = get_settings()
        mode = settings.google_sheets_mode
        if mode == "disabled":
            return False

        if mode == "mock":
            self.mock_tabs.setdefault(tab, []).append(row)
            try:
                out_file = self._mirror_dir() / f"{tab.lower()}.csv"
                is_new = not out_file.exists()
                with out_file.open("a", encoding="utf-8", newline="") as fh:
                    writer = csv.writer(fh)
                    if is_new and tab in TAB_HEADERS:
                        writer.writerow(TAB_HEADERS[tab])
                    writer.writerow(row)
            except Exception:
                pass
            return True

        try:
            if mode == "service_account":
                token = await self._get_google_access_token()
                sheet_id = settings.google_sheets_spreadsheet_id
                url = (
                    f"https://sheets.googleapis.com/v4/spreadsheets/{sheet_id}"
                    f"/values/{tab}!A1:append?valueInputOption=USER_ENTERED"
                )
                async with httpx.AsyncClient(timeout=10.0) as client:
                    resp = await client.post(
                        url,
                        headers={"Authorization": f"Bearer {token}"},
                        json={"values": [row]},
                    )
                    resp.raise_for_status()
                return True

            if mode == "webhook" and settings.google_sheets_webhook_url:
                body_bytes = json.dumps({"action": "append", "owner_email": settings.google_sheets_owner_email, "tab": tab, "headers": TAB_HEADERS.get(tab, []), "row": row}).encode("utf-8")
                sig = (
                    hmac.new(settings.google_sheets_webhook_secret.encode("utf-8"), body_bytes, hashlib.sha256).hexdigest()
                    if settings.google_sheets_webhook_secret
                    else ""
                )
                async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
                    resp = await client.post(
                        settings.google_sheets_webhook_url,
                        content=body_bytes,
                        headers={"Content-Type": "application/json", "X-Sheets-Signature": sig},
                    )
                    resp.raise_for_status()
                return True
        except Exception as exc:
            logger.warning("google_sheets_sync_error", tab=tab, error=type(exc).__name__)
        return False

    async def replace_tab(self, tab: str, rows: list[list[str]]) -> bool:
        settings = get_settings()
        mode = settings.google_sheets_mode
        values = [TAB_HEADERS.get(tab, [])] + rows
        if mode == "disabled":
            return False

        if mode == "mock":
            self.mock_tabs[tab] = list(rows)
            try:
                out_file = self._mirror_dir() / f"{tab.lower()}.csv"
                with out_file.open("w", encoding="utf-8", newline="") as fh:
                    writer = csv.writer(fh)
                    writer.writerows(values)
            except Exception:
                pass
            return True

        try:
            if mode == "service_account":
                token = await self._get_google_access_token()
                sheet_id = settings.google_sheets_spreadsheet_id
                async with httpx.AsyncClient(timeout=15.0) as client:
                    await client.post(
                        f"https://sheets.googleapis.com/v4/spreadsheets/{sheet_id}/values/{tab}!A:Z:clear",
                        headers={"Authorization": f"Bearer {token}"},
                    )
                    resp = await client.put(
                        f"https://sheets.googleapis.com/v4/spreadsheets/{sheet_id}/values/{tab}!A1?valueInputOption=USER_ENTERED",
                        headers={"Authorization": f"Bearer {token}"},
                        json={"values": values},
                    )
                    resp.raise_for_status()
                return True

            if mode == "webhook" and settings.google_sheets_webhook_url:
                body_bytes = json.dumps({"action": "replace", "owner_email": settings.google_sheets_owner_email, "tab": tab, "values": values}).encode("utf-8")
                sig = (
                    hmac.new(settings.google_sheets_webhook_secret.encode("utf-8"), body_bytes, hashlib.sha256).hexdigest()
                    if settings.google_sheets_webhook_secret
                    else ""
                )
                async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
                    resp = await client.post(
                        settings.google_sheets_webhook_url,
                        content=body_bytes,
                        headers={"Content-Type": "application/json", "X-Sheets-Signature": sig},
                    )
                    resp.raise_for_status()
                return True
        except Exception as exc:
            logger.warning("google_sheets_replace_error", tab=tab, error=type(exc).__name__)
        return False

    async def sync_callback(self, cb: CallbackRequest) -> bool:
        return await self.append_row(
            "Callbacks",
            [
                cb.id,
                _fmt_ist(cb.created_at),
                cb.name,
                cb.phone,
                cb.preferred_location_slug or "gudiyattam",
                cb.condition_note or "",
                cb.status,
            ],
        )

    async def sync_appointment(
        self,
        appt: Appointment,
        doctor_name: str,
        location_name: str,
        treatment_title: str = "",
    ) -> bool:
        return await self.append_row(
            "Appointments",
            [
                appt.reference_code,
                _fmt_ist(appt.updated_at),
                appt.patient_name,
                appt.patient_phone,
                appt.patient_email or "",
                doctor_name,
                location_name,
                treatment_title,
                appt.mode,
                _fmt_ist(appt.slot_start),
                appt.status,
            ],
        )

    async def sync_patient(self, patient: Patient, user: User) -> bool:
        return await self.append_row(
            "Patients",
            [
                patient.patient_code,
                _fmt_ist(patient.created_at),
                user.name,
                user.phone,
                user.email or "",
                patient.gender or "",
                patient.preferred_language,
                "Yes",
                "Active" if user.is_active and user.deleted_at is None else "Deleted",
                "0",
                "",
                "",
                "",
            ],
        )

    async def sync_patients_info_tab(self) -> int:
        _, rows = await self.build_tab_rows("Patients")
        await self.replace_tab("Patients", rows)
        return len(rows)

    async def build_tab_rows(self, tab_key: str) -> tuple[list[str], list[list[str]]]:
        key = tab_key.lower()
        async with db_session() as db:
            if key == "callbacks":
                items = (
                    await db.scalars(
                        select(CallbackRequest).order_by(CallbackRequest.created_at.desc())
                    )
                ).all()
                return TAB_HEADERS["Callbacks"], [
                    [c.id, _fmt_ist(c.created_at), c.name, c.phone, c.preferred_location_slug or "", c.condition_note or "", c.status]
                    for c in items
                ]
            if key == "appointments":
                docs = {d.id: d.name_en for d in (await db.scalars(select(Doctor))).all()}
                locs = {loc.id: loc.name_en for loc in (await db.scalars(select(Location))).all()}
                trs = {
                    t.id: t.translations["en"]["title"]
                    for t in (await db.scalars(select(Treatment))).all()
                    if "en" in t.translations and "title" in t.translations["en"]
                }
                appts = (
                    await db.scalars(select(Appointment).order_by(Appointment.slot_start.desc()))
                ).all()
                return TAB_HEADERS["Appointments"], [
                    [
                        a.reference_code,
                        _fmt_ist(a.updated_at),
                        a.patient_name,
                        a.patient_phone,
                        a.patient_email or "",
                        docs.get(a.doctor_id, a.doctor_id),
                        locs.get(a.location_id, a.location_id),
                        trs.get(a.treatment_id or "", ""),
                        a.mode,
                        _fmt_ist(a.slot_start),
                        a.status,
                    ]
                    for a in appts
                ]
            if key == "patients":
                users = {
                    u.id: u
                    for u in (await db.scalars(select(User).where(User.role == "patient"))).all()
                }
                pts = (
                    await db.scalars(select(Patient).order_by(Patient.created_at.desc()))
                ).all()
                docs = {d.id: d.name_en for d in (await db.scalars(select(Doctor))).all()}
                all_appts = (
                    await db.scalars(
                        select(Appointment)
                        .where(Appointment.patient_id.is_not(None))
                        .order_by(Appointment.slot_start.desc())
                    )
                ).all()
                appts_by_patient: dict[str, list[Appointment]] = {}
                for appt in all_appts:
                    if appt.patient_id:
                        appts_by_patient.setdefault(appt.patient_id, []).append(appt)

                all_records = (
                    await db.scalars(
                        select(MedicalRecord).order_by(MedicalRecord.visit_date.desc(), MedicalRecord.created_at.desc())
                    )
                ).all()
                latest_record_by_patient: dict[str, MedicalRecord] = {}
                for rec in all_records:
                    existing = latest_record_by_patient.get(rec.patient_id)
                    if existing is None or (existing.record_type != "prescription" and rec.record_type == "prescription"):
                        latest_record_by_patient[rec.patient_id] = rec

                wa_consents = (
                    await db.scalars(
                        select(Consent)
                        .where(Consent.consent_type == "whatsapp_updates", Consent.user_id.is_not(None))
                        .order_by(Consent.recorded_at.desc())
                    )
                ).all()
                wa_by_user: dict[str, bool] = {}
                for c in wa_consents:
                    if c.user_id and c.user_id not in wa_by_user:
                        wa_by_user[c.user_id] = c.granted

                rows: list[list[str]] = []
                for p in pts:
                    u = users.get(p.user_id)
                    p_appts = appts_by_patient.get(p.id, [])
                    latest_appt = p_appts[0] if p_appts else None
                    latest_rec = latest_record_by_patient.get(p.id)
                    wa_opt_in = wa_by_user.get(p.user_id, True)
                    status_label = "Active" if (u and u.is_active and u.deleted_at is None) else "Deleted"
                    rows.append(
                        [
                            p.patient_code,
                            _fmt_ist(p.created_at),
                            u.name if u else "",
                            u.phone if u else "",
                            (u.email or "") if u else "",
                            p.gender or "",
                            p.preferred_language,
                            "Yes" if wa_opt_in else "No",
                            status_label,
                            str(len(p_appts)),
                            _fmt_ist(latest_appt.slot_start) if latest_appt else "",
                            docs.get(latest_appt.doctor_id, "") if latest_appt else "",
                            f"{latest_rec.title} ({_fmt_ist(latest_rec.visit_date)})" if latest_rec else "",
                        ]
                    )
                return TAB_HEADERS["Patients"], rows
            if key == "doctors":
                docs_all = (await db.scalars(select(Doctor))).all()
                return TAB_HEADERS["Doctors"], [
                    [d.slug, d.name_en, d.name_ta, d.credentials, d.registration_no or "", d.specialty_en, str(d.experience_years), str(d.consultation_fee_inr)]
                    for d in docs_all
                ]
            if key == "treatments":
                trs_all = (
                    await db.scalars(select(Treatment).order_by(Treatment.display_order.asc()))
                ).all()
                return TAB_HEADERS["Treatments"], [
                    [
                        t.slug,
                        t.category,
                        t.translations["en"]["title"] if "en" in t.translations else t.slug,
                        t.translations["ta"]["title"] if "ta" in t.translations else "",
                        t.translations["en"]["duration"] if "en" in t.translations else "",
                        str(t.is_featured),
                    ]
                    for t in trs_all
                ]
            if key == "locations":
                locs_all = (await db.scalars(select(Location))).all()
                return TAB_HEADERS["Locations"], [
                    [loc.slug, loc.name_en, loc.address_en, loc.phone, loc.hours_en, loc.maps_url]
                    for loc in locs_all
                ]
        raise ValueError(f"Unsupported sheet tab: {tab_key}")

    async def export_tab_csv(self, tab_key: str) -> str:
        headers, rows = await self.build_tab_rows(tab_key)
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(headers)
        writer.writerows(rows)
        return buf.getvalue()

    async def sync_all_clinic_data(self) -> dict[str, int]:
        counts: dict[str, int] = {}
        for tab_name in TAB_HEADERS:
            _, rows = await self.build_tab_rows(tab_name)
            await self.replace_tab(tab_name, rows)
            counts[tab_name] = len(rows)
        return counts


google_sheets_service = GoogleSheetsService()
