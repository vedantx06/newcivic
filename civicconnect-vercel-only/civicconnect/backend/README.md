# CivicConnect Flask API on Vercel

This directory is deployed as its own Vercel project from the same GitHub repository.

- Vercel project root directory: `backend`
- Framework/runtime: Flask (Python; auto-detected by Vercel)
- Entry point: `app.py` exporting `app`
- No Render service or Docker container is required.

Set these server-side environment variables in the backend Vercel project:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (secret; never expose to browser)
- `FRONTEND_ORIGIN` (the exact deployed frontend origin, e.g. `https://civicconnect.vercel.app`)
- `GEMINI_API_KEY` (optional until AI assistance is used)
- `GEMINI_MODEL` (optional; defaults in app)
- `GOOGLE_MAPS_SERVER_API_KEY` (optional until reverse geocoding is used)

After deploying, test `https://YOUR-BACKEND-DEPLOYMENT.vercel.app/api/health`.
