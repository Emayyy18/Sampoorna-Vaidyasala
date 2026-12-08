from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.core.config import Settings
from app.services.notifications import NotificationDispatcher


@pytest.mark.asyncio
async def test_production_sms_email_confirmations_dispatch():
    dispatcher = NotificationDispatcher()
    mock_resp = MagicMock()
    mock_resp.raise_for_status = MagicMock()
    mock_post = AsyncMock(return_value=mock_resp)
    mock_client = MagicMock()
    mock_client.__aenter__ = AsyncMock(return_value=MagicMock(post=mock_post))
    mock_client.__aexit__ = AsyncMock(return_value=None)

    prod_settings = Settings(
        environment="production",
        jwt_secret_key="a" * 64,
        sms_provider="twilio",
        twilio_account_sid="AC123",
        twilio_auth_token="tok123",
        twilio_from_number="+15550001111",
        email_provider="resend",
        resend_api_key="re_123",
        staff_alert_email="desk@sampoornavaidyasala.in",
        staff_alert_phone="+919025957054",
    )

    with (
        patch("app.services.notifications.get_settings", return_value=prod_settings),
        patch("app.services.notifications.httpx.AsyncClient", return_value=mock_client),
    ):
        await dispatcher.send_booking_confirmation(
            "+919840011223",
            "pat@example.com",
            "SV-2026-9999",
            "Dr. R. Mohan, BAMS",
            "10 Dec 2026, 10:00 AM IST",
            "https://sampoornavaidyasala.in/en/appointments/manage?ref=SV-2026-9999",
        )
        await dispatcher.notify_staff_callback("cb-1", "gudiyattam")

    urls = [call.args[0] for call in mock_post.call_args_list]
    assert any("api.twilio.com" in u for u in urls)
    assert any("api.resend.com" in u for u in urls)
    assert len(urls) == 4
