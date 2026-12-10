"""Single source of truth for clinic brand & metadata on the backend."""

from app.core.config import get_settings


def get_clinic_profile() -> dict:
    settings = get_settings()
    return {
        "name": settings.clinic_name,
        "tamil_name": "சம்பூர்ண வைத்தியசாலை",
        "subtitle": "Ayurvedic White Patch & Chronic Skin Care",
        "founded_year": 1992,
        "support_email": "Sampoornavaidyasalai@gmail.com",
        "primary_phone": "+919025957054",
        "landline": "04171-229016",
        "booking_desk_phone": "+919994486669",
        "chief_physician_phone": "+919865415652",
        "whatsapp_number": "919025957054",
        "domain": settings.clinic_domain,
        "data_retention_years": 7,
        "policy_version": "2026-12-v1",
    }
