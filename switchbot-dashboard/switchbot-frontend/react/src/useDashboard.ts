import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, createApiClient } from './api'
import type { MeterDevice, StatusResponse } from './types'

const REFRESH_INTERVAL = 30_000

export const api = createApiClient()

interface Snapshot {
  meters: MeterDevice[]
  status: StatusResponse
  refreshedAt: Date
}

export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    const requestId = error.requestId ? ` Request ID: ${error.requestId}` : ''
    return `HTTP ${error.status}: ${error.message}.${requestId}`
  }
  return error instanceof Error ? error.message : 'Unknown error'
}

export function rateLimitMessage(error: unknown): string | null {
  if (error instanceof ApiError && error.status === 429) {
    return `Too many requests. Try again later. ${describeError(error)}`
  }
  return null
}

export function useDashboard() {
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [error, setError] = useState<unknown>()
  const [refreshError, setRefreshError] = useState<unknown>()
  const [refreshing, setRefreshing] = useState(false)
  const request = useRef<AbortController | null>(null)

  const reload = useCallback((replacePending = false) => {
    if (request.current) {
      if (!replacePending) return
      request.current.abort()
    }
    const controller = new AbortController()
    const { signal } = controller
    request.current = controller

    return Promise.all([api.fetchMeters(signal), api.fetchStatus(signal)])
      .then(([meters, status]) => {
        if (!signal.aborted) {
          setSnapshot({ meters: meters.meters, status, refreshedAt: new Date() })
          setError(undefined)
          setRefreshError((previous: unknown) => rateLimitMessage(previous) ? undefined : previous)
        }
      })
      .catch((error: unknown) => {
        if (!signal.aborted) setError(error)
        controller.abort()
      })
      .finally(() => {
        if (request.current === controller) request.current = null
      })
  }, [])

  useEffect(() => {
    void reload()
    const interval = window.setInterval(reload, REFRESH_INTERVAL)
    return () => {
      window.clearInterval(interval)
      request.current?.abort()
      request.current = null
    }
  }, [reload])

  async function refresh() {
    setRefreshing(true)
    setRefreshError(undefined)
    try {
      try {
        await api.triggerRefresh()
      } catch (error) {
        setRefreshError(error)
        if (rateLimitMessage(error)) return
      }
      await reload(true)
    } finally {
      setRefreshing(false)
    }
  }

  return { snapshot, error, refresh, refreshing, refreshError }
}
