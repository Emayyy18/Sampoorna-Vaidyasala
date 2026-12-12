from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient

from app.services.google_sheets import google_sheets_service


@pytest.mark.asyncio
async def test_forms_sync_to_google_sheets_mirror(client: AsyncClient, app_ctx: dict):
    # 1. Urgent Callback form appends to Callbacks tab
    cb = await client.post(
        "/api/v1/callbacks",
        json={"name": "Meena Sundaram", "phone": "+919840055566", "preferred_location_slug": "gudiyattam"},
    )
    assert cb.status_code == 201
    assert any(row[2] == "Meena Sundaram" for row in google_sheets_service.mock_tabs["Callbacks"])

    # 2. Patient registration appends to Patients tab
    phone_p = "+919840055577"
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "name": "Suresh Babu",
            "phone": phone_p,
            "email": "suresh.babu@example.com",
            "password": "SureshPassword#1",
            "consent_dpdp": True,
        },
    )
    assert reg.status_code == 201
    assert any(row[2] == "Suresh Babu" for row in google_sheets_service.mock_tabs["Patients"])

    # 3. Appointment booking appends to Appointments tab
    docs = (await client.get("/api/v1/doctors")).json()["items"]
    dr = docs[0]
    target_day = (datetime.now(UTC) + timedelta(days=2)).date().isoformat()
    avail = (await client.get(f"/api/v1/availability?doctor_id={dr['id']}&date={target_day}&mode=in_clinic")).json()
    slot_one = next(s["slot_start"] for s in avail["slots"] if s["available"])

    bk = await client.post(
        "/api/v1/appointments",
        json={
            "location_slug": "gudiyattam",
            "doctor_id": dr["id"],
            "treatment_slug": "vitiligo-repigmentation",
            "mode": "in_clinic",
            "slot_start": slot_one,
            "patient_name": "Suresh Babu",
            "patient_phone": phone_p,
            "consent_medical": True,
        },
    )
    assert bk.status_code == 201
    assert any(row[2] == "Suresh Babu" and row[-1] == "confirmed" for row in google_sheets_service.mock_tabs["Appointments"])

    # 4. Admin sync & CSV export endpoints + RBAC check
    pat_tok = reg.json()["access_token"]
    assert (await client.post("/api/v1/admin/sheets/sync", headers={"Authorization": f"Bearer {pat_tok}"})).status_code == 403

    adm_login = await client.post(
        "/api/v1/auth/login",
        json={"identifier": app_ctx["creds"]["admin_email"], "password": app_ctx["creds"]["admin_password"]},
    )
    adm_tok = adm_login.json()["access_token"]

    sync_res = await client.post("/api/v1/admin/sheets/sync", headers={"Authorization": f"Bearer {adm_tok}"})
    assert sync_res.status_code == 200
    assert sync_res.json()["counts"]["Treatments"] == 12
    assert sync_res.json()["counts"]["Doctors"] == 2
    assert sync_res.json()["counts"]["Patients"] >= 2

    csv_res = await client.get("/api/v1/admin/sheets/export/callbacks", headers={"Authorization": f"Bearer {adm_tok}"})
    assert csv_res.status_code == 200
    assert "Meena Sundaram" in csv_res.text

    patients_csv = await client.get("/api/v1/admin/sheets/export/patients", headers={"Authorization": f"Bearer {adm_tok}"})
    assert patients_csv.status_code == 200
    assert "Patient Code,Registered IST,Patient Name,Phone,Email,Gender,Language,WhatsApp Updates,Account Status,Total Appointments,Last Appointment IST,Consulting Doctor,Latest Prescription / Record" in patients_csv.text
    assert "Anand Krishnan" in patients_csv.text
    assert "Suresh Babu" in patients_csv.text
