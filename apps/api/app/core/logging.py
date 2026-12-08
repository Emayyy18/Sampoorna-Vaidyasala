import contextvars
import logging
from collections.abc import MutableMapping
from typing import Any

import structlog

request_id_ctx: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")

SENSITIVE_KEYS = {
    "password",
    "password_hash",
    "otp",
    "code",
    "token",
    "refresh_token",
    "access_token",
    "phone",
    "mobile",
    "email",
    "dob",
    "totp_secret",
    "authorization",
    "cookie",
}


def scrub_pii(_: Any, __: str, event_dict: MutableMapping[str, Any]) -> MutableMapping[str, Any]:
    """Redact sensitive health/PII fields so they never reach logs."""
    event_dict["request_id"] = request_id_ctx.get("-")
    for key in list(event_dict.keys()):
        lowered = key.lower()
        if any(s in lowered for s in SENSITIVE_KEYS):
            event_dict[key] = "[REDACTED]"
    return event_dict


def configure_logging(level: str = "INFO") -> None:
    logging.basicConfig(level=getattr(logging, level.upper(), logging.INFO), format="%(message)s")
    structlog.configure(
        processors=[
            structlog.processors.TimeStamper(fmt="iso", utc=True),
            structlog.processors.add_log_level,
            scrub_pii,
            structlog.processors.JSONRenderer(),
        ],
        wrapper_class=structlog.make_filtering_bound_logger(
            getattr(logging, level.upper(), logging.INFO)
        ),
        cache_logger_on_first_use=True,
    )


logger = structlog.get_logger("sampoorna_api")
