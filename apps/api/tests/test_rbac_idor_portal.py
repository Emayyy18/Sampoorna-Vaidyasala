from __future__ import annotations

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_rbac_and_idor_cross_patient_protection(client: AsyncClient, app_ctx: dict):
    # 1. Anonymous blocked
    assert (await client.get("/api/v1/me")).status_code == 401
    assert (await client.get("/api/v1/admin/dashboard")).status_code == 401

    # 2. Seeded Patient A (Anand SV-983) logs in and lists records
    login_a = await client.post(
        "/api/v1/auth/login",
        json={"identifier": app_ctx["creds"]["patient_phone"], "password": app_ctx["creds"]["patient_password"]},
    )
    assert login_a.status_code == 200
    token_a = login_a.json()["access_token"]

    # Patient A cannot access admin routes
    assert (await client.get("/api/v1/admin/dashboard", headers={"Authorization": f"Bearer {token_a}"})).status_code == 403

    recs_a = await client.get("/api/v1/me/records", headers={"Authorization": f"Bearer {token_a}"})
    assert recs_a.status_code == 200
    record_id_a = recs_a.json()["items"][0]["id"]

    # Patient A can obtain signed URL & download real decrypted PDF
    dl_meta = await client.get(
        f"/api/v1/me/records/{record_id_a}/download",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert dl_meta.status_code == 200
    signed_path = dl_meta.json()["signed_url"]
    file_res = await client.get(signed_path)
    assert file_res.status_code == 200
    assert file_res.content.startswith(b"%PDF-")

    # 3. Register Patient B and verify IDOR protection against Patient A's record
    phone_b = "+919777712345"
    reg_b = await client.post(
        "/api/v1/auth/register",
        json={
            "name": "Patient B",
            "phone": phone_b,
            "email": "patient.b@example.com",
            "password": "PatientBPassword#1",
            "consent_dpdp": True,
        },
    )
    assert reg_b.status_code == 201
    token_b = reg_b.json()["access_token"]

    idor_attempt = await client.get(
        f"/api/v1/me/records/{record_id_a}/download",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert idor_attempt.status_code == 403

    # 4. Upload validation on Patient B messages
    bad_upload = await client.post(
        "/api/v1/me/messages",
        headers={"Authorization": f"Bearer {token_b}"},
        data={"subject": "Rash photo", "body": "Checking attachment validation"},
        files={"attachment": ("malware.exe", b"MZ-not-a-pdf", "application/octet-stream")},
    )
    assert bad_upload.status_code == 400

    ok_upload = await client.post(
        "/api/v1/me/messages",
        headers={"Authorization": f"Bearer {token_b}"},
        data={"subject": "Lab summary", "body": "Sharing recent blood report."},
        files={"attachment": ("report.pdf", b"%PDF-1.4\n1 0 obj\n%%EOF", "application/pdf")},
    )
    assert ok_upload.status_code == 201

    # 5. DPDP data export & account erasure
    export_res = await client.get("/api/v1/me/export", headers={"Authorization": f"Bearer {token_b}"})
    assert export_res.status_code == 200
    assert export_res.json()["account"]["name"] == "Patient B"

    del_res = await client.delete("/api/v1/me", headers={"Authorization": f"Bearer {token_b}"})
    assert del_res.status_code == 200
    assert (await client.get("/api/v1/me", headers={"Authorization": f"Bearer {token_b}"})).status_code == 401


@pytest.mark.asyncio
async def test_admin_treatment_rich_text_sanitization_and_audit_logs(client: AsyncClient, app_ctx: dict):
    login = await client.post(
        "/api/v1/auth/login",
        json={"identifier": app_ctx["creds"]["admin_email"], "password": app_ctx["creds"]["admin_password"]},
    )
    token = login.json()["access_token"]

    create_res = await client.post(
        "/api/v1/admin/treatments",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "slug": "keloid-ayurvedic-care",
            "category": "chronic_skin",
            "translations": {
                "en": {
                    "title": "Keloid Care",
                    "subtitle": "Herbal softening",
                    "overview": "<p>Safe care</p><script>alert('xss')</script>",
                    "duration": "12 weeks",
                }
            },
        },
    )
    assert create_res.status_code == 201
    overview = create_res.json()["treatment"]["translations"]["en"]["overview"]
    assert "<script>" not in overview
    assert "<p>Safe care</p>" in overview

    logs = await client.get("/api/v1/admin/audit-logs", headers={"Authorization": f"Bearer {token}"})
    assert logs.status_code == 200
    assert logs.json()["total"] >= 1


@pytest.mark.asyncio
async def test_public_catalog_portal_and_staff_workflow(client: AsyncClient, app_ctx: dict):
    locs = await client.get("/api/v1/locations")
    assert locs.status_code == 200
    assert locs.json()["total"] == 3

    tr_list = await client.get("/api/v1/treatments?search=vitiligo")
    assert tr_list.status_code == 200
    assert tr_list.json()["total"] >= 1

    tr_detail = await client.get("/api/v1/treatments/vitiligo-repigmentation")
    assert tr_detail.status_code == 200
    assert "ta" in tr_detail.json()["treatment"]["translations"]

    # Patient login -> check /me, /appointments/me, /me/messages
    login_p = await client.post(
        "/api/v1/auth/login",
        json={"identifier": app_ctx["creds"]["patient_phone"], "password": app_ctx["creds"]["patient_password"]},
    )
    tok_p = login_p.json()["access_token"]
    me = await client.get("/api/v1/me", headers={"Authorization": f"Bearer {tok_p}"})
    assert me.status_code == 200
    assert me.json()["patient_code"] == "SV-983"

    patch_me = await client.patch(
        "/api/v1/me",
        headers={"Authorization": f"Bearer {tok_p}"},
        json={"preferred_language": "ta", "consent_whatsapp_updates": True},
    )
    assert patch_me.status_code == 200

    my_appts = await client.get("/api/v1/appointments/me", headers={"Authorization": f"Bearer {tok_p}"})
    assert my_appts.status_code == 200
    assert my_appts.json()["total"] >= 1

    msgs = await client.get("/api/v1/me/messages", headers={"Authorization": f"Bearer {tok_p}"})
    assert msgs.status_code == 200
    assert msgs.json()["total"] >= 1

    # Staff dashboard & callback pipeline
    login_adm = await client.post(
        "/api/v1/auth/login",
        json={"identifier": app_ctx["creds"]["admin_email"], "password": app_ctx["creds"]["admin_password"]},
    )
    tok_adm = login_adm.json()["access_token"]
    dash = await client.get("/api/v1/admin/dashboard", headers={"Authorization": f"Bearer {tok_adm}"})
    assert dash.status_code == 200
    assert dash.json()["total_patients"] >= 1
