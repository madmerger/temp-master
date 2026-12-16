import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { downloadBackup, getMeters, getStatus, POLL_INTERVAL, refreshMeters, type Meter, type TimeScale } from './api';
import { MeterCard } from './MeterCard';
import { isStaleMeter } from './meters';
import { ThemeControl } from './ThemeControl';

const timeRanges = {
  hour: 'Last Hour',
  day: 'Last 24 Hours',
  week: 'Last 7 Days',
  month: 'Last 30 Days',
  year: 'Last Year',
} satisfies Record<TimeScale, string>;

export default function App() {
  const [timeScale, setTimeScale] = useState<TimeScale>('day');
  const client = useQueryClient();
  const meters = useQuery({
    queryKey: ['meters'],
    queryFn: ({ signal }) => getMeters(signal),
    refetchInterval: POLL_INTERVAL,
  });
  const status = useQuery({
    queryKey: ['status'],
    queryFn: ({ signal }) => getStatus(signal),
    refetchInterval: POLL_INTERVAL,
  });
  const refresh = useMutation({
    mutationFn: refreshMeters,
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: ['meters'] }),
      client.invalidateQueries({ queryKey: ['status'] }),
    ]),
  });
  const backup = useMutation({ mutationFn: downloadBackup });

  const disconnected = meters.isError || status.isError;
  const loading = meters.isPending || status.isPending;
  const now = Date.now();
  const active: Meter[] = [];
  const stale: Meter[] = [];
  for (const meter of meters.data?.meters ?? []) {
    (isStaleMeter(meter.last_updated, now) ? stale : active).push(meter);
  }
  const errors = [
    ['Could not load meters', meters.error],
    ['Could not load status', status.error],
    ['Could not refresh', refresh.error],
    ['Could not download backup', backup.error],
  ] as const;

  return (
    <>
      <header className="site-header">
        <div className="page header-content">
          <h1>Temp Master Dashboard</h1>
          <div className="header-actions">
            <span className={`badge ${disconnected ? 'error' : loading ? 'neutral' : 'success'}`} role="status">
              {disconnected ? 'Disconnected' : loading ? 'Connecting…' : 'Connected'}
            </span>
            <ThemeControl />
          </div>
        </div>
      </header>
      <main className="page dashboard">
        <div className="toolbar">
          <label className="range-control">
            Time range
            <select value={timeScale} onChange={(event) => setTimeScale(event.target.value as TimeScale)}>
              {Object.entries(timeRanges).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button className="primary" disabled={refresh.isPending} onClick={() => refresh.mutate()}>
            {refresh.isPending ? 'Refreshing…' : 'Refresh Data'}
          </button>
          <button disabled={backup.isPending} onClick={() => backup.mutate()}>
            {backup.isPending ? 'Downloading…' : 'Download Backup'}
          </button>
        </div>

        {status.data && (
          <div className="summary">
            <span>Monitoring {status.data.meters_count} {status.data.meters_count === 1 ? 'meter' : 'meters'}</span>
            {meters.data && <span>Last refresh: {new Date(meters.dataUpdatedAt).toLocaleTimeString()}</span>}
          </div>
        )}
        {status.data?.configured === false && <p className="notice">SwitchBot credentials are not configured. Showing locally stored data.</p>}
        {status.data?.is_rate_limited && (
          <p className="notice warning" role="alert">
            <strong>Rate limited.</strong> SwitchBot API limit reached. Retry in {status.data.backoff_remaining} seconds.
          </p>
        )}
        {errors.map(([label, error]) => error && <p key={label} className="notice error" role="alert">{label}: {error.message}</p>)}
        {loading && <p className="notice" role="status">Loading dashboard data…</p>}
        {meters.data?.meters.length === 0 && <p className="notice">No meters found.</p>}

        {active.length > 0 && (
          <section aria-labelledby="active-meters">
            <h2 id="active-meters">Active meters</h2>
            <div className="meter-grid">
              {active.map((meter) => <MeterCard key={meter.device_id} meter={meter} timeScale={timeScale} />)}
            </div>
          </section>
        )}
        {stale.length > 0 && (
          <section className="stale-section" aria-labelledby="stale-meters">
            <h2 id="stale-meters" lang="ja">未更新のメーター</h2>
            <p lang="ja">1週間以上更新されていないデバイス</p>
            <div className="meter-grid">
              {stale.map((meter) => <MeterCard key={meter.device_id} meter={meter} timeScale={timeScale} stale />)}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
