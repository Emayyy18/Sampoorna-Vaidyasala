# Architecture Overview — Sampoorna Vaidyasala

## Components
1. **Frontend (`apps/web`):** Next.js 15 App Router, TypeScript, Tailwind CSS v4 with custom CSS tokens (`--color-navy`, `--color-teal`, `--color-sage`, `--color-sand`, `--color-brass`, `--color-ivory`), `next-intl` (`en` & `ta`), Framer Motion, dynamically loaded GSAP `ScrollTrigger`, React Hook Form + Zod, and TanStack Query.
2. **Backend (`apps/api`):** Async FastAPI, Pydantic v2, SQLAlchemy 2.0 + Alembic (`SQLite` with `aiosqlite` locally / `PostgreSQL 16` with `asyncpg` in production), `Redis 7` sliding-window rate limiter, Argon2id + PyJWT + Fernet/AES field & file encryption, and pluggable notification/video adapters.
3. **Reverse Proxy (`infra/caddy/Caddyfile`):** Terminates TLS in production, applies HSTS & security headers, and routes `/api/*` to FastAPI and `/*` to Next.js.

## Brand Configurability
To rebrand or update clinic details across both apps:
- Frontend config: `apps/web/src/config/clinic.ts`
- Backend config: `apps/api/app/core/clinic_config.py`
- Logo & clinic photos: `apps/web/public/images/`
