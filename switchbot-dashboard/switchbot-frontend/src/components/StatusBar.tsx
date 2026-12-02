import type { Status } from '../types';
import { pad2 } from '../utils';

export function StatusBar({ status, lastRefresh }: { status: Status; lastRefresh: Date }) {
  const count = status.meters_count;
  const refreshTime = [lastRefresh.getHours(), lastRefresh.getMinutes(), lastRefresh.getSeconds()].map(pad2).join(':');

  return (
    <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-blue-100 px-4 py-3 text-sm text-blue-900 dark:bg-blue-950 dark:text-blue-200">
      <span>Monitoring {count} {count === 1 ? 'meter' : 'meters'}</span>
      <span>Last refresh: {refreshTime}</span>
    </div>
  );
}
