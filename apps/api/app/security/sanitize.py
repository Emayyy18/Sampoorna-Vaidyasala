from __future__ import annotations

import re
from typing import Any

import nh3
import phonenumbers
from fastapi import HTTPException, status

ALLOWED_HTML_TAGS = {"p", "br", "strong", "em", "ul", "ol", "li", "h3", "h4", "blockquote"}
ALLOWED_HTML_ATTRS: dict[str, set[str]] = {}


def sanitize_rich_html(html: str) -> str:
    """Allow-list sanitize admin-authored clinical rich text to prevent XSS."""
    return nh3.clean(html, tags=ALLOWED_HTML_TAGS, attributes=ALLOWED_HTML_ATTRS)


def normalize_phone(raw_phone: str, default_region: str = "IN") -> str:
    """Normalize phone numbers to strict E.164 format."""
    cleaned = re.sub(r"[^\d+]", "", raw_phone.strip())
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": "INVALID_PHONE", "message": "Please enter a valid mobile number."},
        )
    if re.fullmatch(r"[6-9]\d{9}", cleaned):
        cleaned = f"+91{cleaned}"
    try:
        parsed = phonenumbers.parse(cleaned, default_region)
        if not phonenumbers.is_valid_number(parsed):
            raise ValueError("Invalid phone number")
        return phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.E164)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": "INVALID_PHONE", "message": "Please enter a valid mobile number."},
        ) from exc


def reject_nosql_operators(payload: Any) -> None:
    """Defense-in-depth check ensuring no MongoDB $-operators sneak into dynamic dicts."""
    if isinstance(payload, dict):
        for k, v in payload.items():
            if isinstance(k, str) and (k.startswith("$") or "." in k):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "INVALID_INPUT", "message": "Invalid field key."},
                )
            reject_nosql_operators(v)
    elif isinstance(payload, list):
        for item in payload:
            reject_nosql_operators(item)
