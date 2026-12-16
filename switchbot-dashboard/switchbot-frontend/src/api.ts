export type TimeScale = 'hour' | 'day' | 'week' | 'month' | 'year';

export interface Meter {
  device_id: string;
  device_name: string;
  device_type: string;
  current_temperature: number | null;
  current_humidity: number | null;
  battery: number | null;
  last_updated: string | null;
}

interface MetersResponse {
  meters: Meter[];
  last_updated: string | null;
}

interface StatusResponse {
  configured: boolean;
  meters_count: number;
  is_rate_limited: boolean;
  backoff_remaining: number;
}

interface HistoryResponse {
  history: { timestamp: string; temperature: number }[];
}

const apiBase = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') ?? '';
export const POLL_INTERVAL = 30_000;

async function request(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = typeof body?.detail === 'string' ? `: ${body.detail}` : '';
    const requestId = body?.request_id ?? response.headers.get('X-Request-ID');
    throw new Error(`HTTP ${response.status}${detail}${requestId ? ` (Request ID: ${requestId})` : ''}`);
  }
  return response;
}

async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  return (await request(`${apiBase}${path}`, { signal })).json();
}

export const getMeters = (signal: AbortSignal) =>
  getJson<MetersResponse>('/api/meters', signal);
export const getStatus = (signal: AbortSignal) =>
  getJson<StatusResponse>('/api/status', signal);
export const getHistory = (deviceId: string, timeScale: TimeScale, signal: AbortSignal) =>
  getJson<HistoryResponse>(`/api/meters/${encodeURIComponent(deviceId)}/history?time_scale=${timeScale}`, signal);
export async function refreshMeters() {
  await request(`${apiBase}/api/meters/refresh`, { method: 'POST' });
}

export async function downloadBackup() {
  const response = await request('/api/backup');
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] ?? 'switchbot_backup.db';
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
