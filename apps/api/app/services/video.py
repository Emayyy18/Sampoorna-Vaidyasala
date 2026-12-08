from __future__ import annotations

import hashlib
import hmac

from app.core.config import get_settings


def build_video_meeting_link(appointment_id: str, doctor_slug: str) -> str:
    """Pluggable telehealth video link generator with HMAC-derived room token."""
    settings = get_settings()
    digest = hmac.new(
        settings.signed_url_secret.encode("utf-8"),
        f"{appointment_id}:{doctor_slug}".encode(),
        hashlib.sha256,
    ).hexdigest()[:14]
    base = settings.video_base_url.rstrip("/")
    return f"{base}/sampoorna-care-{doctor_slug}-{digest}"
