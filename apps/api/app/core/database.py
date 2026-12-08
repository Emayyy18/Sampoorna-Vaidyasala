from __future__ import annotations

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.models.sql import Base


class SQLState:
    engine: AsyncEngine | None = None
    session_factory: async_sessionmaker[AsyncSession] | None = None
    dialect: str = "sqlite"
    is_in_memory: bool = False
    supports_transactions: bool = True


sql_state = SQLState()


def _resolve_database_url(settings_url: str, force_memory: bool | None) -> tuple[str, bool]:
    if force_memory is True:
        return "sqlite+aiosqlite:///:memory:", True
    if force_memory is None and get_settings().use_in_memory_db:
        return "sqlite+aiosqlite:///:memory:", True
    return settings_url, ":memory:" in settings_url


def _attach_sqlite_pragmas(engine: AsyncEngine, is_memory: bool) -> None:
    @event.listens_for(engine.sync_engine, "connect")
    def _set_sqlite_pragma(dbapi_conn, _connection_record) -> None:
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON;")
        cursor.execute("PRAGMA busy_timeout=5000;")
        if not is_memory:
            cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.close()


async def init_db(force_mock: bool | None = None, database_url_override: str | None = None) -> None:
    if sql_state.engine is not None:
        await close_db()

    settings = get_settings()
    if database_url_override:
        db_url = database_url_override
        is_memory = ":memory:" in db_url
    else:
        db_url, is_memory = _resolve_database_url(settings.database_url, force_mock)

    is_sqlite = db_url.startswith("sqlite")
    sql_state.dialect = "sqlite" if is_sqlite else "postgresql"
    sql_state.is_in_memory = is_memory
    sql_state.supports_transactions = True

    engine_kwargs: dict = {"echo": settings.database_echo}
    if is_sqlite:
        engine_kwargs["connect_args"] = {"check_same_thread": False}
        if is_memory:
            engine_kwargs["poolclass"] = StaticPool
    else:
        engine_kwargs["pool_pre_ping"] = True
        engine_kwargs["pool_size"] = 10
        engine_kwargs["max_overflow"] = 20

    engine = create_async_engine(db_url, **engine_kwargs)
    if is_sqlite:
        _attach_sqlite_pragmas(engine, is_memory)

    sql_state.engine = engine
    sql_state.session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def close_db() -> None:
    if sql_state.engine is not None:
        await sql_state.engine.dispose()
        sql_state.engine = None
        sql_state.session_factory = None


async def ping_db() -> bool:
    if sql_state.engine is None:
        return False
    try:
        async with sql_state.engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    if sql_state.session_factory is None:
        raise RuntimeError("SQL database is not initialized.")
    async with sql_state.session_factory() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise


@asynccontextmanager
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    if sql_state.session_factory is None:
        raise RuntimeError("SQL database is not initialized.")
    async with sql_state.session_factory() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
