from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.core.config import get_settings
from app.core.database import close_db, init_db
from app.core.logging import configure_logging, logger, request_id_ctx
from app.core.redis import redis_store
from app.db.migrations import run_migrations
from app.routers import admin, appointments, auth, health, portal, public
from app.security.headers import SecurityContextMiddleware
from app.seed import seed_database


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    configure_logging(settings.log_level)
    await init_db()
    await redis_store.init()
    await run_migrations()
    if settings.environment in ("development", "test"):
        await seed_database(print_credentials=(settings.environment == "development"))
    logger.info("api_startup_complete", environment=settings.environment)
    yield
    await redis_store.close()
    await close_db()
    logger.info("api_shutdown_complete")


def create_app() -> FastAPI:
    settings = get_settings()
    is_dev = settings.environment == "development"

    app = FastAPI(
        title=f"{settings.clinic_name} API",
        version="1.0.0",
        docs_url="/api/v1/docs" if is_dev else None,
        redoc_url="/api/v1/redoc" if is_dev else None,
        openapi_url="/api/v1/openapi.json" if is_dev else None,
        lifespan=lifespan,
    )

    app.add_middleware(SecurityContextMiddleware)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.allowed_hosts)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Idempotency-Key", "X-CSRF-Token", "X-Request-ID"],
    )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_: Request, exc: HTTPException):
        req_id = request_id_ctx.get("-")
        if isinstance(exc.detail, dict):
            code = exc.detail.get("code", "HTTP_ERROR")
            msg = exc.detail.get("message", "Request failed.")
            details = exc.detail.get("details")
        else:
            code = "HTTP_ERROR"
            msg = str(exc.detail)
            details = None
        return JSONResponse(
            status_code=exc.status_code,
            content={"code": code, "message": msg, "details": details, "request_id": req_id},
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={
                "code": "VALIDATION_ERROR",
                "message": "Invalid input parameters.",
                "details": {"errors": exc.errors()},
                "request_id": request_id_ctx.get("-"),
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_: Request, exc: Exception):
        logger.error("unhandled_api_error", error_type=type(exc).__name__)
        return JSONResponse(
            status_code=500,
            content={
                "code": "INTERNAL_ERROR",
                "message": "An unexpected error occurred.",
                "request_id": request_id_ctx.get("-"),
            },
        )

    prefix = "/api/v1"
    app.include_router(health.router, prefix=prefix)
    app.include_router(auth.router, prefix=prefix)
    app.include_router(public.router, prefix=prefix)
    app.include_router(appointments.router, prefix=prefix)
    app.include_router(portal.router, prefix=prefix)
    app.include_router(admin.router, prefix=prefix)
    return app


app = create_app()
