"""Idempotent SQL schema migration tracking and DDL verification."""

from __future__ import annotations

from sqlalchemy import select, text

from app.core.database import Base, db_session, sql_state
from app.models.sql import SchemaMigration

MIGRATIONS = [
    (
        "2026_12_07_001_sql_schema",
        "Create relational SQL schema, foreign keys, check constraints, and partial unique slot index",
    ),
    (
        "2026_12_07_002_remove_otp_table",
        "Drop deprecated otp_codes table for password-based authentication",
    ),
    (
        "2026_12_10_003_update_clinic_gmail",
        "Update clinic location email to Sampoornavaidyasalai@gmail.com",
    ),
    (
        "2026_12_10_004_update_clinic_maps_url",
        "Update clinic Google Maps link to https://maps.app.goo.gl/ghxVsELNq4m5whyD6?g_st=ac",
    ),
]


async def run_migrations() -> None:
    """Ensure SQL tables exist and record applied schema migration versions."""
    if sql_state.engine is None:
        raise RuntimeError("SQL engine is not initialized.")

    async with sql_state.engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.execute(text("DROP TABLE IF EXISTS otp_codes"))
        await conn.execute(
            text(
                "UPDATE locations SET email = 'Sampoornavaidyasalai@gmail.com' "
                "WHERE lower(email) = 'sampoornavaidyasala@gmail.com'"
            )
        )
        await conn.execute(
            text(
                "UPDATE locations SET maps_url = 'https://maps.app.goo.gl/ghxVsELNq4m5whyD6?g_st=ac' "
                "WHERE maps_url LIKE '%fEkAuwidjCWwkbdu6%'"
            )
        )
        await conn.execute(
            text(
                "UPDATE locations SET maps_embed_url = "
                "'https://www.google.com/maps?q=Sampoorna+Vaidyasala,+Pakkam,+Gudiyattam,+Tamil+Nadu+632601&output=embed' "
                "WHERE slug IN ('gudiyattam', 'chennai-tele') "
                "AND maps_embed_url LIKE '%q=Pakkam,Gudiyattam%'"
            )
        )

    async with db_session() as db:
        for version, description in MIGRATIONS:
            existing = await db.scalar(
                select(SchemaMigration).where(SchemaMigration.version == version)
            )
            if not existing:
                db.add(SchemaMigration(version=version, description=description))
        await db.commit()
