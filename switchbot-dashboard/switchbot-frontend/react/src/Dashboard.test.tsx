// @vitest-environment jsdom

import { Chart } from 'chart.js'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Dashboard } from './Dashboard'
import type { MeterDevice } from './types'

vi.mock('chart.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('chart.js')>()
  return {
    ...actual,
    Chart: Object.assign(vi.fn(function () {
      return { destroy: vi.fn() }
    }), { register: vi.fn() }),
  }
})

const now = new Date('2026-03-10T12:00:00Z')
const active: MeterDevice = {
  device_id: 'active',
  device_name: 'Bedroom Meter',
  device_type: 'Meter',
  hub_device_id: null,
  current_temperature: 23,
  current_humidity: 50,
  battery: 100,
  last_updated: now.toISOString(),
}
const stale: MeterDevice = {
  ...active,
  device_id: 'stale',
  device_name: '極道',
  last_updated: '2026-03-03T12:00:00Z',
  battery: null,
}
const fetchMock = vi.fn<typeof fetch>()
let root: Root
let container: HTMLDivElement
let limited = false

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(now)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', fetchMock)
  vi.clearAllMocks()
  limited = false
  fetchMock.mockImplementation(async (input) => {
    const path = String(input)
    if (path.endsWith('/api/meters')) return Response.json({ meters: [active, stale] })
    if (path.endsWith('/api/status')) {
      return Response.json({ meters_count: 2, is_rate_limited: limited, backoff_remaining: 67 })
    }
    if (path.includes('/history?')) {
      return Response.json({ history: [{ timestamp: now.toISOString(), temperature: 23 }] })
    }
    if (path.endsWith('/api/meters/refresh')) return Response.json({ status: 'ok' })
    throw new Error(`Unexpected fetch: ${path}`)
  })
  localStorage.clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function renderDashboard() {
  await act(async () => root.render(<Dashboard />))
}

function requestCount(path: string) {
  return fetchMock.mock.calls.filter(([input]) => String(input).endsWith(path)).length
}

it('defaults to dark, re-themes the chart without refetching, and restores light on remount', async () => {
  await renderDashboard()
  expect(document.documentElement.dataset.theme).toBe('dark')
  const toggle = container.querySelector<HTMLButtonElement>('.theme-toggle')!
  expect(toggle.getAttribute('aria-pressed')).toBe('false')
  const chart = vi.mocked(Chart)
  const darkConfig = chart.mock.lastCall?.[1]
  expect(darkConfig?.options?.scales?.x?.ticks?.color).toBeTruthy()

  await act(async () => toggle.click())
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('temp-master-theme')).toBe('light')
  expect(toggle.getAttribute('aria-pressed')).toBe('true')
  expect(chart.mock.lastCall?.[1].options?.scales?.x?.ticks?.color).not.toBe(darkConfig?.options?.scales?.x?.ticks?.color)
  expect(requestCount('/history?time_scale=day')).toBe(1)

  await act(async () => root.unmount())
  root = createRoot(container)
  await renderDashboard()
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(container.querySelector('.theme-toggle')?.textContent).toContain('Light')
})

it('shows aliases, separates stale meters, and fetches history only for active meters in the chosen range', async () => {
  await renderDashboard()
  expect(container.querySelector('[aria-labelledby="active-title"]')?.textContent).toContain('第1蒸留塔 (T-101)')
  const staleSection = container.querySelector('[aria-labelledby="stale-title"]')
  expect(staleSection?.textContent).toContain('粉砕機 (G-1701)')
  expect(staleSection?.textContent).not.toContain('Battery')
  expect(staleSection?.querySelector('canvas')).toBeNull()
  expect(requestCount('/api/meters/active/history?time_scale=day')).toBe(1)

  const range = container.querySelector('select')!
  await act(async () => {
    range.value = 'week'
    range.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect(requestCount('/api/meters/active/history?time_scale=week')).toBe(1)
  expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/stale/history'))).toBe(false)
})

it('polls meters, status and active charts at 30 seconds and stops on unmount', async () => {
  await renderDashboard()
  await act(async () => vi.advanceTimersByTimeAsync(29_999))
  expect(requestCount('/api/meters')).toBe(1)
  await act(async () => vi.advanceTimersByTimeAsync(1))
  expect(requestCount('/api/meters')).toBe(2)
  expect(requestCount('/api/status')).toBe(2)
  expect(requestCount('/history?time_scale=day')).toBe(2)
  await act(async () => root.unmount())
  await vi.advanceTimersByTimeAsync(60_000)
  expect(requestCount('/api/meters')).toBe(2)
})

it('shows the upstream backoff, preserves existing meters on an HTTP 429, and recovers on polling', async () => {
  limited = true
  await renderDashboard()
  expect(container.querySelector('[role="status"]')?.textContent).toContain('Retry in 67 seconds')

  fetchMock.mockResolvedValueOnce(Response.json({ detail: 'Slow down', request_id: 'req429' }, { status: 429 }))
  await act(async () => vi.advanceTimersByTimeAsync(30_000))
  expect(container.querySelector('[role="status"]')?.textContent).toContain('HTTP 429')
  expect(container.querySelector('[role="status"]')?.textContent).toContain('Request ID: req429')
  expect(container.textContent).toContain('第1蒸留塔 (T-101)')

  limited = false
  await act(async () => vi.advanceTimersByTimeAsync(30_000))
  expect(container.querySelector('[role="status"]')).toBeNull()
})

it('keeps a throttled manual refresh warning only until the next successful poll', async () => {
  await renderDashboard()
  fetchMock.mockResolvedValueOnce(Response.json({ detail: 'Slow down' }, { status: 429 }))
  const refreshButton = container.querySelector<HTMLButtonElement>('button.primary')!
  await act(async () => refreshButton.click())
  expect(container.querySelector('[role="status"]')?.textContent).toContain('Refresh was rate limited')
  expect(requestCount('/api/meters/refresh')).toBe(1)
  expect(requestCount('/api/meters')).toBe(1)
  expect(refreshButton.disabled).toBe(false)

  fetchMock.mockRejectedValueOnce(new Error('network unavailable'))
  await act(async () => vi.advanceTimersByTimeAsync(30_000))
  expect(container.querySelector('[role="status"]')?.textContent).toContain('Refresh was rate limited')

  limited = true
  await act(async () => vi.advanceTimersByTimeAsync(30_000))
  expect(container.querySelector('[role="status"]')?.textContent).toContain('SwitchBot API rate limit reached')

  limited = false
  await act(async () => vi.advanceTimersByTimeAsync(30_000))
  expect(container.querySelector('[role="status"]')).toBeNull()
  expect(requestCount('/api/meters/refresh')).toBe(1)
})

it('shows and clears the status backoff after a successful manual refresh', async () => {
  await renderDashboard()
  expect(container.querySelector('[role="status"]')).toBeNull()
  fetchMock.mockImplementationOnce(async () => {
    limited = true
    return Response.json({ status: 'ok', message: 'Data collection triggered', meters_count: 2 })
  })

  const refreshButton = container.querySelector<HTMLButtonElement>('button.primary')!
  await act(async () => refreshButton.click())
  expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/meters/refresh'), expect.objectContaining({ method: 'POST' }))
  expect(requestCount('/api/status')).toBe(2)
  expect(container.querySelector('[role="status"]')?.textContent).toContain('SwitchBot API rate limit reached. Retry in 67 seconds.')
  expect(container.querySelector('[role="alert"]')).toBeNull()
  expect(refreshButton.disabled).toBe(false)

  limited = false
  await act(async () => vi.advanceTimersByTimeAsync(30_000))
  expect(container.querySelector('[role="status"]')).toBeNull()
})

it('saves the downloaded backup with its server-provided name', async () => {
  await renderDashboard()
  const createObjectURL = vi.fn(() => 'blob:backup')
  const revokeObjectURL = vi.fn()
  vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }))
  const click = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    click(this.download, this.href)
  })
  fetchMock.mockResolvedValueOnce(new Response('database', {
    headers: { 'Content-Disposition': 'attachment; filename="backup.db"' },
  }))
  const button = [...container.querySelectorAll('button')].find(({ textContent }) => textContent === 'Download Backup')!

  await act(async () => button.click())
  expect(requestCount('/api/backup')).toBe(1)
  expect(createObjectURL).toHaveBeenCalledOnce()
  expect(click).toHaveBeenCalledWith('backup.db', 'blob:backup')
  expect(button.disabled).toBe(false)
  await act(async () => vi.advanceTimersByTimeAsync(1))
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:backup')
})
