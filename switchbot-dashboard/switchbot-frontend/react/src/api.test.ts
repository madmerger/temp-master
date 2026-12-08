import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, createApiClient } from './api'
import type { TimeScale } from './types'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('API client', () => {
  it('uses the default host when VITE_API_URL is unset', async () => {
    vi.stubEnv('VITE_API_URL', undefined)
    const data = { meters: [], last_updated: null }
    fetchMock.mockResolvedValueOnce(Response.json(data))

    await expect(createApiClient().fetchMeters()).resolves.toEqual(data)
    expect(fetchMock).toHaveBeenCalledWith('https://snakeroom.fly.dev/api/meters', expect.anything())
  })

  it('uses the configured host for JSON requests and passes through caller signals', async () => {
    vi.stubEnv('VITE_API_URL', 'https://example.test/')
    fetchMock.mockImplementation(async () => Response.json({}))
    const api = createApiClient()
    const { signal } = new AbortController()

    await api.fetchStatus(signal)
    await api.triggerRefresh(signal)
    await api.fetchHistory('device / 1', 'week')

    expect(fetchMock).toHaveBeenNthCalledWith(1, 'https://example.test/api/status', { signal })
    expect(fetchMock).toHaveBeenNthCalledWith(2, 'https://example.test/api/meters/refresh', { method: 'POST', signal })
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      'https://example.test/api/meters/device%20%2F%201/history?time_scale=week',
      { signal: expect.any(AbortSignal) },
    )
  })

  it('uses a relative URL when configured for the same-origin proxy', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({}))
    await createApiClient('/').fetchStatus()
    expect(fetchMock).toHaveBeenCalledWith('/api/status', expect.anything())
  })

  it('aborts superseded history for the same device without aborting another device', async () => {
    const complete = new Map<string, () => void>()
    fetchMock.mockImplementation((input, init) => new Promise((resolve, reject) => {
      const url = new URL(String(input))
      const id = url.pathname.split('/')[3]
      const timeScale = url.searchParams.get('time_scale') as TimeScale
      complete.set(`${id}:${timeScale}`, () => resolve(Response.json({ device_id: id, time_scale: timeScale })))
      const signal = init?.signal
      signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
    }))
    const api = createApiClient('https://example.test')
    const outdated = api.fetchHistory('first', 'day')
    const unrelated = api.fetchHistory('second', 'day')
    const current = api.fetchHistory('first', 'week')

    await expect(outdated).rejects.toHaveProperty('name', 'AbortError')
    complete.get('second:day')?.()
    complete.get('first:week')?.()
    await expect(unrelated).resolves.toMatchObject({ device_id: 'second', time_scale: 'day' })
    await expect(current).resolves.toMatchObject({ device_id: 'first', time_scale: 'week' })
  })

  it('allows the caller to abort a history request', async () => {
    fetchMock.mockImplementation(async (_input, init) => new Promise((_resolve, reject) => {
      const signal = init?.signal
      signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
    }))
    const controller = new AbortController()
    const result = createApiClient().fetchHistory('device', 'day', controller.signal)
    controller.abort()
    await expect(result).rejects.toHaveProperty('name', 'AbortError')
  })

  it('combines caller and superseding cancellation when AbortSignal.any is unavailable', async () => {
    vi.stubGlobal('AbortSignal', Object.defineProperty(class extends AbortSignal {}, 'any', { value: undefined }))
    fetchMock.mockImplementation(async (_input, init) => new Promise((_resolve, reject) => {
      const signal = init?.signal
      signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
    }))
    const api = createApiClient()
    const caller = new AbortController()
    const outdated = api.fetchHistory('device', 'day', caller.signal)
    const current = api.fetchHistory('device', 'week', caller.signal)

    await expect(outdated).rejects.toHaveProperty('name', 'AbortError')
    const reason = new Error('caller cancelled')
    caller.abort(reason)
    await expect(current).rejects.toBe(reason)
  })

  it('downloads backup data from the same origin and keeps the file name', async () => {
    fetchMock.mockResolvedValueOnce(new Response('backup data', {
      headers: { 'Content-Disposition': 'attachment; filename="backup.db"' },
    }))

    const result = await createApiClient('https://example.test').downloadBackup()

    expect(fetchMock).toHaveBeenCalledWith('/api/backup', expect.anything())
    expect(result.filename).toBe('backup.db')
    await expect(result.blob.text()).resolves.toBe('backup data')
  })

  it('includes the HTTP status and request ID on API errors', async () => {
    fetchMock.mockResolvedValueOnce(Response.json(
      { detail: 'Internal Server Error', request_id: 'abc123' },
      { status: 500 },
    ))

    await expect(createApiClient().downloadBackup()).rejects.toMatchObject(
      new ApiError(500, 'abc123', 'Internal Server Error'),
    )
  })
})
