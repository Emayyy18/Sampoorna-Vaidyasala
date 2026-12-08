# Security Architecture & Verification Guide — Sampoorna Vaidyasala

This platform handles sensitive personal health data (consultations, prescriptions, diagnostic reports) and enforces defense-in-depth controls aligned with **OWASP ASVS**, **WCAG 2.2 AA**, and **India's DPDP Act**.

---

## 1. Rate Limiting & Bot Protection
- **Engine:** Redis-backed sliding-window sorted sets (`app/core/redis.py`), with thread-safe in-memory fallback for Docker-free local runs.
- **Thresholds (`app/security/rate_limit.py` & `app/security/headers.py`):**
  - `POST /api/v1/auth/login`: `5 / 15 min` per target (`email` or `phone`) + `15 / 15 min` per IP + progressive DB lockout
  - `POST /api/v1/auth/register`: `10 / hour` per IP
  - `POST /api/v1/callbacks` & `/api/v1/appointments`: `5 / hour` per IP, `3 / hour` per phone
  - General API: `100 req / min` per IP (`240 req / min` for authenticated requests)
- **Behavior:** Returns `429 Too Many Requests` with `Retry-After` header and records an entry in `audit_logs`.
- **Bot Defense (`app/security/bot_protection.py`):** Hidden honeypot field (`website_url`) + optional Cloudflare Turnstile / hCaptcha (`CAPTCHA_PROVIDER`).

## 2. Authentication, Sessions & 2FA
- **Password Hashing:** `Argon2id` (`time_cost=3`, `memory_cost=65536`, `parallelism=2`). Sign-in accepts Email or Mobile Number + Password across Patient, Receptionist, Doctor, and Admin roles.
- **Tokens:** 15-minute JWT access tokens + opaque rotating refresh tokens stored HMAC-hashed in SQL `refresh_tokens` and delivered via `HttpOnly; Secure; SameSite=Strict` cookies (`/api/v1/auth` path).
- **Reuse Detection:** Replaying a previously rotated refresh token immediately revokes the entire `family_id` and logs `REFRESH_TOKEN_REUSE_DETECTED`.
- **Account Lockout:** 5 consecutive authentication failures trigger exponential lockout (`15m`, `30m`, `60m`) via `users.locked_until`.
- **Staff 2FA:** Optional TOTP 2FA (`pyotp`) encrypted at rest (`totp_secret_enc`) for `admin` and `doctor` roles.
- **Zero User Enumeration:** Login returns uniform generic errors (`Invalid email, mobile number, or password.`).

## 3. Authorization, RBAC & IDOR Prevention
- Server-side `require_roles(...)` enforces `patient | receptionist | doctor | admin` on every endpoint.
- Every patient endpoint binds queries strictly to `current_patient.id` (`get_current_patient`) — cross-patient IDOR attempts return `403 FORBIDDEN` and write `IDOR_RECORD_ACCESS_DENIED` to `audit_logs`.

## 4. SQL & Input/Upload Hardening
- **Parameterized SQL & Injection Prevention:** SQLAlchemy 2.0 ORM binds every query parameter safely; `CHECK` constraints enforce allowed roles, appointment modes, statuses, and treatment categories; `reject_nosql_operators()` additionally rejects `$`-prefixed or dotted keys inside JSON payloads.
- **Double-Booking Guard:** SQL partial unique index `uq_doctor_active_slot` on `(doctor_id, slot_start) WHERE status IN ('confirmed', 'rescheduled')` + ACID SQL transactions + per-slot async lock.
- **Rich Text Sanitization:** Admin treatment descriptions are allow-list sanitized via `nh3`.
- **File Uploads (`app/services/storage.py`):** Extension allow-list (`.pdf`, `.png`, `.jpg`, `.jpeg`), magic-byte MIME sniffing, `<= 10 MB` cap, pluggable AV-scan hook, random UUID `.enc` keys stored outside web root, encrypted at rest with Fernet/AES, served via 60-second HMAC signed download URLs (`/api/v1/files/signed/{token}`).

## 5. Transport, Headers & DPDP Health Privacy
- **Middleware (`app/security/headers.py` & `apps/web/src/middleware.ts`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, strict nonce-based CSP in Next.js, HSTS in production, `TrustedHostMiddleware`, tight CORS allow-list, CSRF double-submit + `Origin` verification on cookie routes, `12 MB` body size limit, and `X-Request-ID` tracing.
- **Health Data Protection:** Sensitive DB fields (`dob_enc`, `notes_enc`, `summary_enc`, `body_enc`) encrypted at rest; `structlog` PII scrubber redacts tokens/phones/emails/OTPs from logs; masked contact info in UI; immutable `audit_logs`; self-serve `GET /api/v1/me/export` & `DELETE /api/v1/me`.

## 6. How to Verify (PowerShell)
```powershell
cd "apps\api"
.\.venv\Scripts\python.exe -m pytest -v --cov=app --cov-report=term-missing
```
Look for passing assertions across:
- `test_rate_limiting_triggers_429_with_retry_after`
- `test_otp_login_refresh_rotation_and_reuse_detection`
- `test_rbac_and_idor_cross_patient_protection`
- `test_nosql_operator_injection_rejected`
- `test_double_booking_race_condition_and_reschedule_cancel`
- `test_security_headers_and_health`
