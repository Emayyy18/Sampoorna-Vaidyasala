from __future__ import annotations

import httpx

from app.core.config import Settings, get_settings
from app.core.logging import logger


class NotificationDispatcher:
    """Pluggable SMS (MSG91/Twilio) / WhatsApp (Meta) / Email (Resend) notification provider."""

    def __init__(self) -> None:
        self.dev_outbox: list[dict[str, str]] = []

    async def _dispatch_sms(
        self,
        settings: Settings,
        phone: str,
        message: str,
    ) -> bool:
        try:
            if settings.sms_provider == "msg91" and settings.msg91_auth_key:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    resp = await client.post(
                        "https://control.msg91.com/api/v5/flow/",
                        headers={"authkey": settings.msg91_auth_key, "Content-Type": "application/json"},
                        json={
                            "template_id": settings.msg91_template_id,
                            "sender": settings.msg91_sender_id,
                            "recipients": [{"mobiles": phone.lstrip("+"), "message": message}],
                        },
                    )
                    resp.raise_for_status()
                return True

            if (
                settings.sms_provider == "twilio"
                and settings.twilio_account_sid
                and settings.twilio_auth_token
                and settings.twilio_from_number
            ):
                async with httpx.AsyncClient(timeout=8.0) as client:
                    resp = await client.post(
                        f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}/Messages.json",
                        auth=(settings.twilio_account_sid, settings.twilio_auth_token),
                        data={
                            "To": phone,
                            "From": settings.twilio_from_number,
                            "Body": message,
                        },
                    )
                    resp.raise_for_status()
                return True
        except Exception as exc:
            logger.warning("sms_dispatch_failed", provider=settings.sms_provider, error=type(exc).__name__)
        return False

    async def _dispatch_whatsapp(self, settings: Settings, phone: str, message: str) -> bool:
        if (
            settings.whatsapp_provider != "meta_whatsapp"
            or not settings.whatsapp_cloud_token
            or not settings.whatsapp_phone_number_id
        ):
            return False
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.post(
                    f"https://graph.facebook.com/v20.0/{settings.whatsapp_phone_number_id}/messages",
                    headers={"Authorization": f"Bearer {settings.whatsapp_cloud_token}"},
                    json={
                        "messaging_product": "whatsapp",
                        "to": phone.lstrip("+"),
                        "type": "text",
                        "text": {"body": message},
                    },
                )
                resp.raise_for_status()
            return True
        except Exception as exc:
            logger.warning("whatsapp_dispatch_failed", error=type(exc).__name__)
        return False

    async def _dispatch_email(self, settings: Settings, to_email: str, subject: str, text: str) -> bool:
        if settings.email_provider != "resend" or not settings.resend_api_key:
            return False
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.post(
                    "https://api.resend.com/emails",
                    headers={"Authorization": f"Bearer {settings.resend_api_key}"},
                    json={
                        "from": settings.email_from,
                        "to": [to_email],
                        "subject": subject,
                        "text": text,
                    },
                )
                resp.raise_for_status()
            return True
        except Exception as exc:
            logger.warning("email_dispatch_failed", error=type(exc).__name__)
        return False

    async def send_booking_confirmation(
        self,
        phone: str,
        email: str | None,
        reference_code: str,
        doctor_name: str,
        slot_label: str,
        manage_url: str,
    ) -> None:
        settings = get_settings()
        summary = (
            f"{settings.clinic_name}: Confirmed {reference_code} with {doctor_name} "
            f"on {slot_label}. Manage/Reschedule: {manage_url}"
        )
        self.dev_outbox.append({"channel": "booking", "reference": reference_code, "summary": summary})

        if settings.environment not in ("development", "test"):
            if settings.sms_provider != "console":
                await self._dispatch_sms(settings, phone, summary)
            elif settings.whatsapp_provider != "console":
                await self._dispatch_whatsapp(settings, phone, summary)
            if email and settings.email_provider != "console":
                await self._dispatch_email(
                    settings,
                    email,
                    f"{settings.clinic_name} Booking Confirmed ({reference_code})",
                    summary,
                )

        logger.info("booking_confirmation_dispatched", reference=reference_code, has_email=bool(email))

    async def notify_staff_callback(self, callback_id: str, location_slug: str | None) -> None:
        settings = get_settings()
        self.dev_outbox.append({"channel": "staff_alert", "callback_id": callback_id})
        alert_text = (
            f"Urgent Callback Request ({callback_id}) for centre "
            f"{location_slug or 'gudiyattam'}. Target response: 15 minutes."
        )
        if settings.environment not in ("development", "test"):
            if settings.staff_alert_phone and settings.sms_provider != "console":
                await self._dispatch_sms(settings, settings.staff_alert_phone, alert_text)
            if settings.staff_alert_email and settings.email_provider != "console":
                await self._dispatch_email(
                    settings,
                    settings.staff_alert_email,
                    f"[{settings.clinic_name}] New 15-Min Callback Lead",
                    alert_text,
                )
        logger.info("staff_callback_alert_sent", callback_id=callback_id, location=location_slug)


notification_dispatcher = NotificationDispatcher()
