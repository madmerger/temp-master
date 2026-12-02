import type { TimeScale } from '../types';

interface ControlsProps {
  timeScale: TimeScale;
  onTimeScaleChange: (timeScale: TimeScale) => void;
  refreshing: boolean;
  downloading: boolean;
  onRefresh: () => void;
  onBackup: () => void;
}

const timeRanges: [TimeScale, string][] = [
  ['hour', 'Last Hour'],
  ['day', 'Last 24 Hours'],
  ['week', 'Last 7 Days'],
  ['month', 'Last 30 Days'],
  ['year', 'Last Year'],
];

export function Controls({ timeScale, onTimeScaleChange, refreshing, downloading, onRefresh, onBackup }: ControlsProps) {
  return (
    <section aria-label="Dashboard controls" className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
      <div className="flex items-center gap-2">
        <label htmlFor="time-scale-select" className="text-sm font-medium">Time Range:</label>
        <select
          id="time-scale-select"
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus-visible:outline-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
          value={timeScale}
          onChange={(event) => onTimeScaleChange(event.target.value as TimeScale)}
        >
          {timeRanges.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={refreshing}
        className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 focus-visible:outline-blue-500 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-700"
      >
        {refreshing ? 'Refreshing...' : 'Refresh Data'}
      </button>
      <button
        type="button"
        onClick={onBackup}
        disabled={downloading}
        className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-100 focus-visible:outline-blue-500 disabled:opacity-60 dark:border-gray-600 dark:hover:bg-gray-700"
      >
        {downloading ? 'Downloading...' : 'Download Backup'}
      </button>
    </section>
  );
}
