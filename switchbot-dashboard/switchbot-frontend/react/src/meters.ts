import type { MeterDevice, TimeScale } from './types'

const STALE_METER_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function isStaleMeter(meter: Pick<MeterDevice, 'last_updated'>, now = Date.now()): boolean {
  const lastUpdated = Date.parse(meter.last_updated ?? '')
  return Number.isNaN(lastUpdated) || now - lastUpdated >= STALE_METER_THRESHOLD_MS
}

export function formatTimestamp(timestamp: string, timeScale: TimeScale): string {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''

  const hours = String(date.getHours()).padStart(2, '0')
  switch (timeScale) {
    case 'hour':
    case 'day':
      return `${hours}:${String(date.getMinutes()).padStart(2, '0')}`
    case 'week':
      return `${DAYS[date.getDay()]} ${hours}`
    case 'month':
    case 'year':
      return `${MONTHS[date.getMonth()]} ${date.getDate()}`
  }
}
