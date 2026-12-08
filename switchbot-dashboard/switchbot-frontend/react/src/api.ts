import type {
  BackupResponse,
  HistoryResponse,
  MetersResponse,
  RefreshResponse,
  StatusResponse,
  TimeScale,
} from './types'

const DEFAULT_API_URL = 'https://snakeroom.fly.dev'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly requestId: string | null,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function fetchResponse(url: string, init: RequestInit): Promise<Response> {
  const response = await fetch(url, init)
  if (response.ok) return response

  const body: unknown = await response.json().catch(() => null)
  init.signal?.throwIfAborted()
  const requestId = body && typeof body === 'object' && 'request_id' in body
    && typeof body.request_id === 'string'
    ? body.request_id
    : response.headers.get('X-Request-ID')
  const detail = body && typeof body === 'object' && 'detail' in body
    && typeof body.detail === 'string'
    ? body.detail
    : `Request failed (HTTP ${response.status})`
  throw new ApiError(response.status, requestId, detail)
}

export function createApiClient(apiUrl = import.meta.env.VITE_API_URL) {
  const baseUrl = (apiUrl?.trim() || DEFAULT_API_URL).replace(/\/+$/, '')
  const pendingHistory = new Map<string, AbortController>()

  async function fetchJson<T>(path: string, init: RequestInit): Promise<T> {
    const response = await fetchResponse(`${baseUrl}${path}`, init)
    const data: T = await response.json()
    init.signal?.throwIfAborted()
    return data
  }

  return {
    fetchMeters(signal?: AbortSignal): Promise<MetersResponse> {
      return fetchJson('/api/meters', { signal })
    },

    fetchStatus(signal?: AbortSignal): Promise<StatusResponse> {
      return fetchJson('/api/status', { signal })
    },

    async fetchHistory(deviceId: string, timeScale: TimeScale, signal?: AbortSignal): Promise<HistoryResponse> {
      signal?.throwIfAborted()
      pendingHistory.get(deviceId)?.abort()
      const controller = new AbortController()
      pendingHistory.set(deviceId, controller)

      const abortFromCaller = () => controller.abort(signal?.reason)
      let requestSignal = controller.signal
      if (signal) {
        if (typeof AbortSignal.any === 'function') {
          requestSignal = AbortSignal.any([controller.signal, signal])
        } else {
          signal.addEventListener('abort', abortFromCaller, { once: true })
        }
      }

      try {
        return await fetchJson(
          `/api/meters/${encodeURIComponent(deviceId)}/history?time_scale=${timeScale}`,
          { signal: requestSignal },
        )
      } finally {
        signal?.removeEventListener('abort', abortFromCaller)
        if (pendingHistory.get(deviceId) === controller) pendingHistory.delete(deviceId)
      }
    },

    triggerRefresh(signal?: AbortSignal): Promise<RefreshResponse> {
      return fetchJson('/api/meters/refresh', { method: 'POST', signal })
    },

    async downloadBackup(signal?: AbortSignal): Promise<BackupResponse> {
      const response = await fetchResponse('/api/backup', { signal })
      const disposition = response.headers.get('Content-Disposition') ?? ''
      const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] ?? 'switchbot_backup.db'
      return { blob: await response.blob(), filename }
    },
  }
}
