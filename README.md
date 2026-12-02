# Temp Master

The [SwitchBot dashboard](switchbot-dashboard/README.md) uses React 18,
TypeScript, Vite, Tailwind CSS, and Recharts.

```bash
cd switchbot-dashboard/switchbot-frontend
npm install
npm run dev
npm run build
```

Open http://localhost:5173 for development. The meter API defaults to
`https://snakeroom.fly.dev`. To connect to a FastAPI backend running on port
8000 locally, start Vite with `VITE_API_URL= npm run dev`; Vite proxies
same-origin `/api` requests. See the dashboard README for backend setup and
deployment.