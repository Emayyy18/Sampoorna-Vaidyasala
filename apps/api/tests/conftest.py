from __future__ import annotations

import os
import tempfile
from collections.abc import AsyncGenerator
from pathlib import Path
from uuid import uuid4

import pytest_asyncio
from httpx import ASGITransport, AsyncClient

os.environ["ENVIRONMENT"] = "test"
os.environ["USE_IN_MEMORY_DB"] = "false"
os.environ["USE_IN_MEMORY_REDIS"] = "true"
os.environ["SEED_PATIENT_PASSWORD"] = "TestPat#2026"
os.environ["SEED_DOCTOR_PASSWORD"] = "TestDoc#2026"
os.environ["SEED_RECEP_PASSWORD"] = "TestRec#2026"
os.environ["SEED_ADMIN_PASSWORD"] = "TestAdm#2026"
_tmp_dir = tempfile.mkdtemp(prefix="sampoorna_storage_")
os.environ["PRIVATE_STORAGE_DIR"] = _tmp_dir

from app.core.config import get_settings  # noqa: E402
from app.core.database import close_db, init_db  # noqa: E402
from app.core.redis import redis_store  # noqa: E402
from app.main import create_app  # noqa: E402
from app.seed import seed_database  # noqa: E402
from app.services.google_sheets import google_sheets_service  # noqa: E402
from app.services.notifications import notification_dispatcher  # noqa: E402


@pytest_asyncio.fixture
async def app_ctx() -> AsyncGenerator[dict, None]:
    get_settings.cache_clear()
    db_path = Path(_tmp_dir) / f"clinic_test_{uuid4().hex}.db"
    await init_db(database_url_override=f"sqlite+aiosqlite:///{db_path.as_posix()}")
    await redis_store.init()
    await redis_store.reset_for_tests()
    notification_dispatcher.dev_outbox.clear()
    google_sheets_service.reset_mock()
    creds = await seed_database(print_credentials=False)
    app = create_app()
    yield {"app": app, "creds": creds, "storage_dir": Path(_tmp_dir)}
    await redis_store.reset_for_tests()
    await close_db()
    for suffix in ("", "-wal", "-shm"):
        p = Path(f"{db_path}{suffix}")
        if p.exists():
            p.unlink(missing_ok=True)


@pytest_asyncio.fixture
async def client(app_ctx: dict) -> AsyncGenerator[AsyncClient, None]:
    transport = ASGITransport(app=app_ctx["app"])
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac
