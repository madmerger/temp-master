# Temp Master Dashboard

Monitor SwitchBot meter temperature, humidity, battery, and reading age. The React dashboard uses TanStack Query to refresh the meter list, status, and active-meter history every 30 seconds. Recharts displays temperature for the selected range (hour, day, week, month, or year). Meters without a valid update in the last seven days appear separately and don't request history. FastAPI stores readings in SQLite and serves them from storage; by default the background collector polls SwitchBot hourly when configured.

## Local development

From `switchbot-dashboard`, start the backend with Python 3.12+ and Poetry:

```sh
cd switchbot-backend
poetry install
# Optional for live SwitchBot data: copy .env.example to .env and fill in the credentials.
poetry run fastapi dev app/main.py
```

In another terminal, use Node.js 24+:

```sh
cd switchbot-frontend
npm ci
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to FastAPI on `http://127.0.0.1:8000` by default. To verify the production build locally, run `npm run build` and open http://localhost:8000 instead: FastAPI serves `switchbot-frontend/dist`, including the SPA fallback for non-API routes.

### Environment variables

| Variable | Where | Behavior |
| --- | --- | --- |
| `VITE_API_URL` | Frontend build or `switchbot-frontend/.env.local` | Optional API origin for meter data, status, and refresh, e.g. `https://api.example.com` (omit `/api`). Empty or unset uses the page's origin. Vite embeds the value at build time; it is not a secret or a container runtime setting. |
| `SWITCHBOT_TOKEN`, `SWITCHBOT_SECRET` | Backend environment or `switchbot-backend/.env` | Enable collection from the SwitchBot API. Stored/imported data remains readable without credentials. |
| `DB_PATH` | Backend runtime | SQLite file; defaults to `/data/app.db` if `/data` exists, otherwise `app.db` in the backend working directory. |
| `BACKUP_DIR` | Backend runtime | Directory for temporary SQLite backup snapshots; defaults to `backups/` beside the database. |

### Seed a local backend without SwitchBot credentials

Run this against a disposable local backend/database (native or Docker). It imports a current meter with chart history and an eight-day-old meter to exercise the stale section:

```sh
python3 - <<'PY' | curl -fsS http://localhost:8000/api/import -H 'Content-Type: application/json' --data-binary @-
import json
from datetime import datetime, timedelta, timezone

now = datetime.now(timezone.utc)
device = dict(device_type="Meter", current_humidity=52, battery=91)
print(json.dumps({"devices": [
    dict(device, device_id="demo-active", device_name="Bedroom Meter",
         current_temperature=24.5, last_updated=now.isoformat(),
         readings=[
             dict(timestamp=(now - timedelta(minutes=minutes)).isoformat(),
                  temperature=temperature, humidity=52)
             for minutes, temperature in [(45, 22.5), (30, 23.7), (15, 23.2), (0, 24.5)]
         ]),
    dict(device, device_id="demo-stale", device_name="Living Meter",
         current_temperature=22.5, last_updated=(now - timedelta(days=8)).isoformat()),
]}))
PY
```

After importing, reload the dashboard or let the 30-second polling interval elapse. The **Refresh Data** button triggers SwitchBot collection and requires credentials.

## Docker

From `switchbot-dashboard`:

```sh
docker build -t temp-master-dashboard .
docker run --rm -p 8000:8000 -v temp-master-data:/data temp-master-dashboard
```

The Node build stage runs `npm ci` and `npm run build`; the Python runtime serves both the API and the production frontend at http://localhost:8000. For a separate API origin, pass `--build-arg VITE_API_URL=https://api.example.com` to `docker build`. To enable live collection, pass the backend credentials at runtime (e.g. `docker run --env-file switchbot-backend/.env …`).

The Fly.io deployment for `temp-master` sets the `VITE_API_URL` build arg in `fly.toml` to `https://snakeroom.fly.dev`, preserving its existing production data source. Local development and plain Docker builds still use the page's origin by default.

## Theme

Use **Light**, **Dark**, or **System** in the header. System is the default and follows the device's color-scheme preference. Backgrounds, cards, notices, and chart colors update immediately; the chosen setting persists in the browser's local storage for that origin.

## API and tests

- `GET /api/meters` — cached meters and latest readings.
- `GET /api/status` — configuration, meter count, and rate-limit backoff.
- `GET /api/meters/{device_id}/history?time_scale=day` — SQLite readings for the selected range.
- `POST /api/meters/refresh` — trigger SwitchBot collection.
- `GET /api/backup` — download a consistent SQLite snapshot from the page's origin, regardless of `VITE_API_URL`.

Frontend: `npm test`, `npm run lint`, and `npm run typecheck` in `switchbot-frontend`. Backend: `poetry run pytest` in `switchbot-backend`.
