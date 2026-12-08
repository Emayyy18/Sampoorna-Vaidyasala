from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_double_booking_race_condition_and_reschedule_cancel(client: AsyncClient):
    docs = (await client.get("/api/v1/doctors")).json()["items"]
    dr = docs[0]
    target_day = (datetime.now(UTC) + timedelta(days=2)).date().isoformat()
    avail = (await client.get(f"/api/v1/availability?doctor_id={dr['id']}&date={target_day}&mode=in_clinic")).json()
    open_slots = [s for s in avail["slots"] if s["available"]]
    assert len(open_slots) >= 2
    slot_one = open_slots[0]["slot_start"]
    slot_two = open_slots[1]["slot_start"]

    # Concurrent double-booking attempt for the EXACT same doctor & slot
    r1_coro = client.post(
        "/api/v1/appointments",
        headers={"Idempotency-Key": "idem-race-1"},
        json={
            "location_slug": "gudiyattam",
            "doctor_id": dr["id"],
            "treatment_slug": "vitiligo-repigmentation",
            "mode": "in_clinic",
            "slot_start": slot_one,
            "patient_name": "Patient One",
            "patient_phone": "+919811100001",
            "consent_medical": True,
        },
    )
    r2_coro = client.post(
        "/api/v1/appointments",
        headers={"Idempotency-Key": "idem-race-2"},
        json={
            "location_slug": "gudiyattam",
            "doctor_id": dr["id"],
            "treatment_slug": "vitiligo-repigmentation",
            "mode": "in_clinic",
            "slot_start": slot_one,
            "patient_name": "Patient Two",
            "patient_phone": "+919811100002",
            "consent_medical": True,
        },
    )
    r1, r2 = await asyncio.gather(r1_coro, r2_coro)
    statuses = sorted([r1.status_code, r2.status_code])
    assert statuses == [201, 409]

    winner = r1 if r1.status_code == 201 else r2
    appt_id = winner.json()["appointment"]["id"]
    manage_token = winner.json()["manage_token"]

    # Reschedule using signed manage_token
    resched = await client.patch(
        f"/api/v1/appointments/{appt_id}/reschedule",
        json={"slot_start": slot_two, "manage_token": manage_token},
    )
    assert resched.status_code == 200
    assert resched.json()["appointment"]["status"] == "rescheduled"

    # Cancel using signed manage_token
    cancel = await client.delete(f"/api/v1/appointments/{appt_id}?manage_token={manage_token}")
    assert cancel.status_code == 200
    assert cancel.json()["status"] == "cancelled"


@pytest.mark.asyncio
async def test_urgent_callback_and_honeypot(client: AsyncClient):
    bot = await client.post(
        "/api/v1/callbacks",
        json={"name": "Bot User", "phone": "+919800011122", "website_url": "https://spam.example"},
    )
    assert bot.status_code == 400
    assert bot.json()["code"] == "BOT_DETECTED"

    ok = await client.post(
        "/api/v1/callbacks",
        json={
            "name": "Karthik",
            "phone": "9840098400",
            "preferred_location_slug": "gudiyattam",
            "condition_note": "White patches on cheek",
        },
    )
    assert ok.status_code == 201
    assert ok.json()["eta_minutes"] == 15
