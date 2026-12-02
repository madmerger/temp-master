import type { Meter, TimeScale } from './types';

export const STALE_METER_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;

export function pad2(n: number) {
  return n < 10 ? '0' + n : String(n);
}

export function formatTimestamp(timestamp: string, timeScale: TimeScale) {
  const date = new Date(timestamp);
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  switch (timeScale) {
    case 'hour':
    case 'day':
      return `${hours}:${minutes}`;
    case 'week':
      return `${days[date.getDay()]} ${hours}`;
    case 'month':
    case 'year':
      return `${months[date.getMonth()]} ${date.getDate()}`;
    default:
      return date.toLocaleString();
  }
}

export function isStaleMeter(meter: Pick<Meter, 'last_updated'>) {
  if (!meter.last_updated) return true;

  const lastUpdated = new Date(meter.last_updated).getTime();
  return Number.isNaN(lastUpdated) || Date.now() - lastUpdated >= STALE_METER_THRESHOLD_MS;
}
