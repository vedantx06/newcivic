# CivicConnect — Citizen Complaint Management System

GitHub-ready full-stack project using Next.js + TypeScript, Python Flask, Supabase PostgreSQL/Auth/Storage, Vercel, and Google APIs. **No Render account or service is used.**

## Architecture and deployment model

This is one GitHub repository deployed as **two Vercel projects** (both on Vercel):

- `frontend/`: Next.js website. Create a Vercel project with Root Directory `frontend`.
- `backend/`: Flask REST API. Create a second Vercel project from the same repository with Root Directory `backend`. Vercel's Python runtime detects the Flask `app` in `app.py`.
- `supabase/schema.sql`: database schema, triggers, indexes, and RLS baseline.

The frontend calls the Flask API at `NEXT_PUBLIC_API_URL` and appends `/api` routes. The API uses the Supabase service key only on the server. Vercel documents automatic Flask deployment and Python runtime support: https://vercel.com/docs/frameworks/backend/flask

## Prerequisites

- Node.js 20+ for local frontend development
- Python 3.12 for local backend development
- GitHub account and Vercel account
- Supabase project

## 1. Supabase setup

1. Create a Supabase project.
2. In SQL Editor, run `supabase/schema.sql`.
3. Copy the Project URL and Publishable key (or legacy anon key) for the browser. Copy the service-role/secret key separately for the backend only.
4. In Authentication → URL Configuration, set the local site URL to `http://localhost:3000`; add the deployed frontend URL to allowed redirect URLs.
5. Enable email/password auth. Configure email confirmation as required.
6. Create a private Storage bucket named `complaint-evidence`. Current release stores attachment metadata; secure file-upload integration remains a hardening task.

## 2. Deploy the Flask backend to Vercel

1. In Vercel, choose Add New → Project and import the CivicConnect GitHub repository.
2. Set **Root Directory** to `backend` (do not use `frontend`).
3. Vercel should detect Flask/Python from `app.py` and `requirements.txt`; do not set a Node build command.
4. Add backend Environment Variables (server-side, without `NEXT_PUBLIC_`):
   - `SUPABASE_URL` = Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = Supabase service-role/secret key
   - `FRONTEND_ORIGIN` = exact frontend URL, e.g. `https://civicconnect.vercel.app`
   - `GEMINI_API_KEY` = Google AI Studio API key (when enabling Gemini)
   - `GEMINI_MODEL` = `gemini-2.5-flash` (optional)
   - `GOOGLE_MAPS_SERVER_API_KEY` = restricted server-side Geocoding API key (when enabling geocoding)
5. Deploy. Copy the backend deployment origin, e.g. `https://civicconnect-api.vercel.app` (do not add `/api`).
6. Test `https://YOUR-BACKEND-URL.vercel.app/api/health`. It should return JSON with status `ok`.

## 3. Deploy the Next.js frontend to Vercel

1. Add another Vercel project and import the **same GitHub repository**.
2. Set **Root Directory** to `frontend`.
3. Framework preset: Next.js. Use the detected/default build settings.
4. Add frontend Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL` = Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Supabase Publishable key (or legacy anon key; variable name retained for code compatibility)
   - `NEXT_PUBLIC_API_URL` = backend Vercel deployment origin, e.g. `https://civicconnect-api.vercel.app` (no trailing `/api`)
5. Deploy. If you change an environment variable, redeploy the frontend.

## 4. Local development

Backend terminal:
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
flask --app app run --debug --port 5000
```

Frontend terminal:
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`; local API base defaults to `http://localhost:5000`.

## 5. First Super Admin

Public registration always creates a `citizen` profile. Never allow public users to select `admin` or `officer`. After registering your account, promote it from Supabase SQL Editor:
```sql
update public.profiles
set role = 'super_admin'
where email = 'YOUR-ADMIN-EMAIL';
```
Create officer accounts through Supabase Auth (invite/create user), then set their profile role to `officer`, assign a department, and add an `officers` record. Never expose the service-role key to the browser.

## 6. Google integrations

- Google OAuth: configure the Google provider in Supabase Auth and add the OAuth credentials/redirect URI there.
- Gemini: set `GEMINI_API_KEY` and optionally `GEMINI_MODEL` in the **backend Vercel project**. Suggestions require citizen review and are not submitted automatically.
- Reverse geocoding: enable Google Geocoding API and set `GOOGLE_MAPS_SERVER_API_KEY` in the **backend Vercel project**. Browser geolocation is requested only after the user clicks the location action.
- Never commit API keys or `.env` files. Restrict Google API keys to only the APIs and application types they need.

## Functional scope in this release

- Email/password registration and login via Supabase Auth; Google OAuth is available once enabled in Supabase.
- Role-aware citizen, officer, and super-admin views.
- Citizen complaint submission and own-complaint listing.
- Officer view of assigned complaints and status updates.
- Admin dashboard, complaint assignment, and report endpoint.
- Server-side authorization and complaint history.
- Gemini-powered complaint drafting assistance (requires API key).
- Consent-based location lookup through Google reverse geocoding (requires Maps API key).

## Production hardening before public launch

This is an MVP foundation, not yet a security-audited production system. Before public launch: configure SMTP/email confirmation; add CAPTCHA and rate limiting; review RLS and role escalation protections; implement signed/private evidence uploads with malware/type/size validation; add pagination, reliable notification delivery, PDF/export jobs, and automated tests; configure backups and monitoring; and perform authorization/security testing. Vercel Functions are request-driven and have platform execution/bundle limits, so long-running background jobs should use a dedicated worker/service if introduced later.
