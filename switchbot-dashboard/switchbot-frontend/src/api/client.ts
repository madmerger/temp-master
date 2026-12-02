import type { HistoryResponse, MetersResponse, RefreshResponse, Status, TimeScale } from '../types';

function apiUrl(path: string) {
  const base = import.meta.env.VITE_API_URL ?? 'https://snakeroom.fly.dev';
  return base.replace(/\/+$/, '') + path;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly requestId: string | null,
    detail?: string,
  ) {
    super(`HTTP ${status}${detail ? `: ${detail}` : ''}${requestId ? ` (Request ID: ${requestId})` : ''}`);
  }
}

async function request(url: string, options?: RequestInit) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const requestId = body?.request_id ?? response.headers.get('X-Request-ID');
    throw new ApiError(response.status, requestId, typeof body?.detail === 'string' ? body.detail : undefined);
  }
  return response;
}

async function getJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await request(apiUrl(path), options);
  return response.json();
}

export function fetchMeters(signal?: AbortSignal) {
  return getJson<MetersResponse>('/api/meters', { signal });
}

export function fetchStatus(signal?: AbortSignal) {
  return getJson<Status>('/api/status', { signal });
}

export function fetchHistory(deviceId: string, timeScale: TimeScale, signal?: AbortSignal) {
  const query = new URLSearchParams({ time_scale: timeScale });
  return getJson<HistoryResponse>(`/api/meters/${encodeURIComponent(deviceId)}/history?${query}`, { signal });
}

export function triggerRefresh() {
  return getJson<RefreshResponse>('/api/meters/refresh', { method: 'POST' });
}

export async function fetchBackup() {
  // Preserve the legacy same-origin download unless an API base is explicitly configured.
  const url = import.meta.env.VITE_API_URL === undefined ? '/api/backup' : apiUrl('/api/backup');
  const response = await request(url);
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] ?? 'switchbot_backup.db';
  return { blob: await response.blob(), filename };
}
