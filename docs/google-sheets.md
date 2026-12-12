# Google Sheets Integration for Forms & Clinic Data

All clinic form submissions (**Urgent Callbacks**, **Appointments**, **Patient Registrations**) and clinic catalog tables (**Doctors**, **Treatments**, **Locations**) sync automatically to structured **Google Sheets** tabs while keeping atomic slot-locking, passwords, OTPs, and AES-encrypted medical PDFs safely inside MongoDB + private encrypted storage.

---

## Sheet Tabs Created
1. `Patients` (**Patients Info**): Patient Code, Registered IST, Patient Name, Phone, Email, Gender, Language, WhatsApp Updates, Account Status, Total Appointments, Last Appointment IST, Consulting Doctor, Latest Prescription / Record
2. `Callbacks`: ID, Created IST, Name, Phone, Location, Condition Note, Status
3. `Appointments`: Reference, Updated IST, Patient Name, Phone, Email, Doctor, Location, Treatment, Mode, Slot IST, Status
4. `Doctors`: Slug, Name (EN), Name (TA), Credentials, Reg No, Specialty, Experience Yrs, Fee INR
5. `Treatments`: Slug, Category, Title (EN), Title (TA), Duration (EN), Featured
6. `Locations`: Slug, Name (EN), Address (EN), Phone, Hours (EN), Maps URL

---

## Setup Option 1: Google Apps Script Webhook (Fastest, No GCP Setup)
1. Sign in to Google Drive as **`sampoornavaidyasalai@gmail.com`** and create a new Google Sheet (e.g. `Sampoorna Vaidyasala Forms & Data`).
2. Open **Extensions → Apps Script** and paste the code from `infra/google-sheets/apps-script.gs`.
3. Click **Deploy → New deployment → Web app** (Execute as: *Me*, Who has access: *Anyone*).
4. Copy the Web App URL into `.env`:
   ```env
   GOOGLE_SHEETS_MODE=webhook
   GOOGLE_SHEETS_OWNER_EMAIL=sampoornavaidyasalai@gmail.com
   GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec
   ```
5. Sign in to `/en/admin`, open the **Google Sheets** tab, and click **Sync All Data to Google Sheets**.

## Setup Option 2: Google Sheets API v4 via Service Account (Recommended for Production)
1. Create a Google Cloud Service Account with the **Google Sheets API** enabled and download its JSON key.
2. Share your target Google Sheet with the service account's `client_email` as **Editor**.
3. Create the tabs (`Callbacks`, `Appointments`, `Patients`, `Doctors`, `Treatments`, `Locations`) or let `/admin` populate them.
4. Set in `.env`:
   ```env
   GOOGLE_SHEETS_MODE=service_account
   GOOGLE_SHEETS_SPREADSHEET_ID=1PxTvd-yEAiil7mb_sK_7ux0Tr6LrKdIOJ8r1aSfA0GY
   GOOGLE_SERVICE_ACCOUNT_JSON=/app/secrets/google-sa.json
   ```

## Local Dev Mode (`mock`)
When `GOOGLE_SHEETS_MODE=mock` (default in `.env.example`), all form rows and full sync snapshots are mirrored cleanly to `storage_private/sheets_mirror/*.csv` and can be downloaded from `/en/admin` → **Google Sheets**.
