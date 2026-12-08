# Sampoorna Vaidyasala — Specialist Dermatology & White Patch Care Platform

Production-grade, bilingual (**English + தமிழ்**) clinic website, live appointment & 15-minute urgent callback system, encrypted **My Care** patient portal, and role-protected staff/doctor console powered by **Next.js 15**, **FastAPI**, **SQLAlchemy 2.0 (SQLite locally / PostgreSQL 16 in production)**, and **Redis 7**.

---

## Clinic Profile (Configurable)
- **Name:** Sampoorna Vaidyasala (`சம்பூர்ண வைத்தியசாலை`)
- **Heritage Centre:** P.O. Pakkam, Gudiyattam, Vellore District, Tamil Nadu 632601 (Near Vaideeshwaran Temple) · Est. **1992**
- **Practitioners:** Vaidyar N. Ramesh Naidu (Dip. in Ayurveda, 34+ yrs) & Dr. R. Mohan, BAMS (Reg. No. 2364/A)
- **Helplines:** `+91 90259 57054` (Dr. Mohan / WhatsApp), `+91 98654 15652` (Vaidyar Ramesh Naidu), `+91 99944 86669` (Booking Desk 4), `04171-229016` (Landline)

---

## Quick Start (Windows PowerShell — No Docker Required)

### 1. Backend (`apps/api`)
```powershell
cd "apps\api"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
On startup in `development`, `app/seed.py` seeds 3 consultation centres, 6 specialists, 12 bilingual treatments, and demo accounts (`patient`, `doctor`, `receptionist`, `admin`), printing the generated demo credentials **once** in the terminal. You can also set `SEED_PATIENT_PASSWORD`, `SEED_DOCTOR_PASSWORD`, `SEED_RECEP_PASSWORD`, and `SEED_ADMIN_PASSWORD` in `.env` before booting.

### 2. Frontend (`apps/web`)
```powershell
cd "apps\web"
npm install
npm run dev
```
Visit `http://localhost:3000/en` or `http://localhost:3000/ta`.

### 3. Docker Compose (PostgreSQL 16 + Redis + Caddy)
```powershell
Copy-Item .env.example .env
docker compose -f infra/docker-compose.yml up -d --build
```

---

## Customization Guides

### Swap Brand Name, Logo, Locations & Images
1. Edit `apps/web/src/config/clinic.ts` and `apps/api/app/core/clinic_config.py` (single source of truth for clinic name, phone lines, branches, and disclaimers).
2. Replace files under `apps/web/public/images/` (`brand/sampoorna-logo.png`, `clinic/`, `awards/`). Never publish real patient photos without explicit documented consent.

### Add a New Language
1. Add the locale code (e.g., `"ml"` or `"te"`) to `locales` in `apps/web/src/i18n/routing.ts`.
2. Duplicate `apps/web/src/i18n/messages/en.json` to `apps/web/src/i18n/messages/<locale>.json` and translate strings.
3. Add matching translations inside SQL table `treatments.translations.<locale>` via `/admin` or `app/seed.py`.

---

## Testing & Verification Commands (PowerShell)
```powershell
# Backend lint, typecheck & pytest (with coverage)
cd "apps\api"
.\.venv\Scripts\python.exe -m ruff check app tests
.\.venv\Scripts\python.exe -m mypy app
.\.venv\Scripts\python.exe -m pytest -v --cov=app --cov-report=term-missing

# Frontend lint, typecheck, unit tests & production build
cd "apps\web"
npm run typecheck
npm run lint
npm run test
npm run build
```

## Documentation
- [Architecture](./docs/architecture.md)
- [Google Sheets Forms & Data Setup](./docs/google-sheets.md)
- [Security & DPDP Checklist](./docs/security.md)
- [API Reference](./docs/api.md) & [OpenAPI JSON](./docs/openapi.json) & [Postman Collection](./docs/postman_collection.json)
- [Deployment & Backups](./docs/deployment.md)
