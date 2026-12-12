# Deployment & Local Runbook (Windows PowerShell + Docker)

## Option A: Docker Compose (PostgreSQL 16 + Redis + FastAPI + Next.js + Caddy)
1. Copy `.env.example` to `.env` and set strong random secrets (`JWT_SECRET_KEY`, `FIELD_ENCRYPTION_KEY`, `SIGNED_URL_SECRET`, `OTP_HMAC_SECRET`, `POSTGRES_PASSWORD`).
2. Start all services:
   ```powershell
   docker compose -f infra/docker-compose.yml up -d --build
   ```
3. On a **fresh production database**, seed initial locations, doctors, schedules, 12 treatments, and staff accounts once (set `SEED_ADMIN_PASSWORD`, `SEED_DOCTOR_PASSWORD`, `SEED_RECEP_PASSWORD`, `SEED_PATIENT_PASSWORD` in `.env` beforehand):
   ```powershell
   docker compose -f infra/docker-compose.yml exec api python -m app.seed
   ```
4. Verify status:
   ```powershell
   docker compose -f infra/docker-compose.yml ps
   Invoke-WebRequest http://localhost:8000/api/v1/ready -UseBasicParsing
   ```

## Option B: Local Windows PowerShell (No Docker Required)
1. **Start Backend (`apps/api`):**
   ```powershell
   cd "apps\api"
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
   ```
   *(Uses persistent local SQLite `sqlite+aiosqlite:///./sampoorna_clinic.db` and `USE_IN_MEMORY_REDIS=true` by default in dev, and seeds demo accounts once on first startup.)*

2. **Start Frontend (`apps/web`):**
   ```powershell
   cd "apps\web"
   npm run dev
   ```
   Open `http://localhost:3000/en` or `http://localhost:3000/ta`.

## PostgreSQL Backup & Restore
Backup:
```powershell
docker compose -f infra/docker-compose.yml exec postgres pg_dump -U clinic_app -Fc sampoorna_clinic > backup.dump
```
Restore:
```powershell
Get-Content backup.dump -AsByteStream | docker compose -f infra/docker-compose.yml exec -T postgres pg_restore -U clinic_app -d sampoorna_clinic --clean
```
