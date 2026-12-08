# Temp Master Dashboard

A fullstack web dashboard to monitor temperature readings from SwitchBot Meter devices.

## Features

- Chart.js temperature charts for active SwitchBot meters, with stale meters listed separately
- Time range switching (hour/day/week/month/year)
- Dark by default, with a light-mode toggle that persists across reloads
- Dashboard polling every 30 seconds and hourly background collection on the backend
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

### Frontend (Node.js 22)

1. Navigate to the frontend directory:
   ```bash
   cd switchbot-frontend
   ```

2. Install dependencies and start Vite against the local FastAPI server:
   ```bash
   npm ci
   VITE_API_URL=/ npm run dev
   ```

3. Open http://localhost:5173 in your browser. Vite proxies `/api` requests to
   FastAPI at http://localhost:8000.

If `VITE_API_URL` is unset, meters, history, status, and refresh requests use
`https://snakeroom.fly.dev`. The backup button always calls the dashboard's
same-origin `/api/backup`, so it requires a FastAPI backend on that origin or
a proxy to it.

## Tests

From `switchbot-frontend/`:

```bash
npm run typecheck
npm run lint
npm test
npx playwright install --with-deps chromium
npm run test:e2e
```

The Playwright suite builds the frontend, serves it locally, and intercepts API
requests. It does not need a backend, credentials, or live meter data.

From `switchbot-backend/`, run `poetry run pytest`.

## Production build

From `switchbot-frontend/`:

```bash
VITE_API_URL=https://snakeroom.fly.dev npm run build
npm run preview
```

Vite writes the production files to `switchbot-frontend/dist/`. The API URL
is embedded at build time; rebuild to change it. Serve `dist/` on a static host
for a frontend-only preview, or use FastAPI to serve both the frontend and the
backend. Vite's preview command is for checking the build locally, not for
running a production server.

## Docker and Fly.io

From `switchbot-dashboard/`:

```bash
docker build -t temp-master .
docker run --rm -p 127.0.0.1:8000:8000 -v temp-master-data:/data temp-master
```

Open http://localhost:8000 for the React dashboard and check
`http://localhost:8000/api/status` for the container's backend. Add
`--env-file switchbot-backend/.env` before the image name to enable SwitchBot
collection. The Node build stage compiles the frontend, and only `dist/` is
copied into the Python runtime at `/app/static`.

The default image keeps the existing Fly.io behavior: data requests use
`https://snakeroom.fly.dev`, and backup stays same-origin. Pass
`--build-arg VITE_API_URL=/` to `docker build` to use the container's own API
for all dashboard requests. The Fly.io workflow builds from this directory on
pushes to `main`; `fly.toml` mounts the SQLite volume at `/data`.

## API Endpoints

- `GET /api/meters` - Returns list of all meter devices with current temperature (from cache)
- `GET /api/meters/{device_id}/history` - Returns temperature history with time_scale parameter
- `POST /api/meters/refresh` - Triggers immediate data collection
- `GET /api/status` - Returns backend status and configuration

Temperature history persists in SQLite. With the Docker volume above, it
survives container replacement.
