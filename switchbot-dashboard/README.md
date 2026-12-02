# Temp Master Dashboard

A fullstack web dashboard to monitor temperature readings from SwitchBot Meter devices.

## Features

- Temperature charts for all SwitchBot Meter devices using Recharts
- Time scale switching (hour/day/week/month/year)
- Light and dark modes
- Auto-refresh every 30 seconds (frontend) with background data collection every 2 minutes (backend)
- Rate limiting protection with exponential backoff
- All API calls are cached - GET endpoints never call SwitchBot API directly

## Setup

### Backend

1. Navigate to the backend directory:
   ```bash
   cd switchbot-backend
   ```

2. Install dependencies:
   ```bash
   poetry install
   ```

3. Copy `.env.example` to `.env` and add your SwitchBot credentials:
   ```bash
   cp .env.example .env
   ```
   
   Get your credentials from the SwitchBot app:
   - Go to Profile > Preferences > About
   - Tap App Version 10 times to enable Developer Options
   - Go to Developer Options > Get Token

4. Start the development server:
   ```bash
   poetry run fastapi dev app/main.py
   ```

### Frontend

The frontend requires Node.js 20+ and npm.

```bash
cd switchbot-frontend
npm install
npm run dev
```

Open http://localhost:5173. By default, meter data comes from
`https://snakeroom.fly.dev`, and backups are downloaded from the dashboard's
own origin. Set `VITE_API_URL` to override the base URL for all API requests.
To use the local FastAPI backend on port 8000, use an empty value
(`VITE_API_URL= npm run dev`, or copy `.env.example` to `.env`).
The Vite dev server proxies same-origin `/api` requests to FastAPI.

Run `npm test` for frontend tests and `npm run build` to type-check and
write the production bundle to `dist/`. The multi-stage Docker build copies
that bundle into FastAPI's `static/` directory. To override the API URL for
a container build, pass `--build-arg VITE_API_URL=<url>` (or an empty value
for same-origin requests).

## API Endpoints

- `GET /api/meters` - Returns list of all meter devices with current temperature (from cache)
- `GET /api/meters/{device_id}/history` - Returns temperature history with time_scale parameter
- `POST /api/meters/refresh` - Triggers immediate data collection
- `GET /api/status` - Returns backend status and configuration
- `GET /api/backup` - Downloads a SQLite backup

## Notes

- Temperature history is stored in memory and resets on backend restart
- Backend data collection interval: 2 minutes minimum
- Frontend refresh interval: 30 seconds
- SwitchBot API has strict rate limits (~10000 requests/day)
