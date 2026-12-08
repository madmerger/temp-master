import { expect, test } from '@playwright/test'
import type { MeterDevice, MeterReading, StatusResponse } from '../react/src/types'

const now = new Date('2026-01-15T12:00:00Z')
const activeMeter: MeterDevice = {
  device_id: 'active',
  device_name: 'Test Lab',
  device_type: 'Meter',
  hub_device_id: null,
  current_temperature: 22,
  current_humidity: 54,
  battery: 85,
  last_updated: '2026-01-15T11:55:00Z',
}
const staleMeter: MeterDevice = {
  ...activeMeter,
  device_id: 'stale',
  device_name: 'Old Lab',
  last_updated: '2026-01-01T00:00:00Z',
}
const readings: MeterReading[] = [
  { timestamp: '2026-01-15T10:55:00Z', temperature: 20, humidity: 55, battery: 85 },
  { timestamp: '2026-01-15T11:55:00Z', temperature: 22, humidity: 54, battery: 85 },
]
const status: StatusResponse = {
  configured: true,
  meters_count: 2,
  is_rate_limited: false,
  backoff_remaining: 0,
  last_api_call: 0,
  collection_interval: 3600,
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(now)
  let refreshed = false
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    switch (url.pathname) {
      case '/api/meters':
        await route.fulfill({
          json: {
            meters: [{ ...activeMeter, current_temperature: refreshed ? 24 : 22 }, staleMeter],
            last_updated: activeMeter.last_updated,
          },
        })
        break
      case '/api/status':
        await route.fulfill({ json: status })
        break
      case '/api/meters/active/history': {
        const timeScale = url.searchParams.get('time_scale')
        await route.fulfill({
          json: { device_id: activeMeter.device_id, time_scale: timeScale, history: timeScale === 'week' ? [] : readings, device: activeMeter },
        })
        break
      }
      case '/api/meters/refresh':
        if (route.request().method() !== 'POST') {
          await route.fulfill({ status: 405 })
          break
        }
        refreshed = true
        await route.fulfill({ json: { status: 'ok', message: 'Refreshed', meters_count: 2 } })
        break
      case '/api/backup':
        await route.fulfill({
          contentType: 'application/x-sqlite3',
          headers: { 'Content-Disposition': 'attachment; filename="test-backup.db"' },
          body: 'Mock backup',
        })
        break
      default:
        await route.fulfill({ status: 404, json: { detail: 'Unexpected API request' } })
    }
  })
})

test('defaults to dark and keeps the selected theme after reload', async ({ page }) => {
  await page.goto('/')
  const toggle = page.getByRole('button', { name: 'Light mode' })
  const body = page.locator('body')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(body).toHaveCSS('background-color', 'rgb(16, 25, 35)')

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(body).toHaveCSS('background-color', 'rgb(242, 246, 250)')
  await page.reload()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(body).toHaveCSS('background-color', 'rgb(242, 246, 250)')

  await toggle.click()
  await page.reload()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(body).toHaveCSS('background-color', 'rgb(16, 25, 35)')
})

test('shows active and stale meters and updates history when the range changes', async ({ page }) => {
  const dailyHistory = page.waitForResponse('**/api/meters/active/history?time_scale=day')
  await page.goto('/')
  expect((await dailyHistory).ok()).toBe(true)

  await expect(page.getByText('Connected', { exact: true })).toBeVisible()
  const active = page.getByRole('region', { name: /Active meters/ })
  const stale = page.getByRole('region', { name: /未更新のメーター/ })
  await expect(active.getByRole('heading', { name: 'Test Lab' })).toBeVisible()
  await expect(active.getByText('Temp 22°C')).toBeVisible()
  await expect(active.getByText('Humidity 54%')).toBeVisible()
  await expect(active.getByText('Battery 85%')).toBeVisible()
  await expect(active.getByRole('img', { name: 'Temperature history for Test Lab' })).toBeVisible()
  await expect(active.getByText('Loading history…')).toBeHidden()
  await expect(stale.getByRole('heading', { name: 'Old Lab' })).toBeVisible()
  await expect(stale.getByRole('img')).toHaveCount(0)

  const weeklyHistory = page.waitForResponse('**/api/meters/active/history?time_scale=week')
  await page.getByLabel('Time range').selectOption('week')
  expect((await weeklyHistory).ok()).toBe(true)
  await expect(active.getByText('No readings in this time range.')).toBeVisible()
})

test('refreshes meter values and downloads a same-origin backup', async ({ page }) => {
  await page.goto('/')
  const active = page.getByRole('region', { name: /Active meters/ })
  await expect(active.getByText('Temp 22°C')).toBeVisible()

  await page.getByRole('button', { name: 'Refresh Data' }).click()
  await expect(active.getByText('Temp 24°C')).toBeVisible()

  const backup = page.waitForRequest((request) => request.url() === new URL('/api/backup', page.url()).href)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download Backup' }).click()
  expect((await backup).method()).toBe('GET')
  expect((await download).suggestedFilename()).toBe('test-backup.db')
})
