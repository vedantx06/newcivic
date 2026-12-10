# Google integrations checklist

## Google Identity / OAuth
1. In Google Cloud Console, create OAuth credentials for a Web application.
2. Configure the OAuth consent screen and authorized domains.
3. In Supabase Dashboard → Authentication → Providers → Google, enable Google and paste Client ID/Secret.
4. Copy the Supabase callback URL displayed in the provider setup into Google OAuth's Authorized redirect URIs.
5. Add `http://localhost:3000` and the production frontend URL to Supabase redirect URL allow-list.
6. The frontend uses Supabase `signInWithOAuth({ provider: 'google' })`.

## Gemini AI
- Create a Gemini API key from Google AI Studio.
- Set `GEMINI_API_KEY` on the Flask host (Render).
- Optional: set `GEMINI_MODEL` (default in this starter: `gemini-2.5-flash`).
- Endpoint: `POST /api/ai/complaint-assist` with `{ "description": "..." }`.
- AI output is advisory only; the citizen reviews it and explicitly submits the complaint.

## Google Maps Geocoding
- Enable Geocoding API in Google Cloud.
- Create a dedicated server API key and restrict it to Geocoding API plus appropriate server application restrictions.
- Set `GOOGLE_MAPS_SERVER_API_KEY` on the Flask host.
- Endpoint: `POST /api/maps/reverse-geocode` with `{ "latitude": 19.07, "longitude": 72.87 }`.
- Browser location is requested only after a citizen clicks "Use my current location".

## Next Maps increment
For a polished map and Places autocomplete, create a *separate* browser key restricted by HTTP referrer to the exact local/deployed domains and only the Maps JavaScript API and Places API (New) required by the implementation. Do not reuse the server key in browser code.

## Security and cost
- Enable billing only after reviewing current Google pricing and quotas.
- Restrict each API key to only the APIs it needs and configure quotas/budget alerts.
- Never put Gemini keys, Google server keys, Supabase service-role keys, or OAuth client secrets in `NEXT_PUBLIC_*` variables or source control.
- Avoid sending personal/sensitive complaint details to AI unless the user has clear notice and the data handling is approved. Provide manual entry as the default alternative.
