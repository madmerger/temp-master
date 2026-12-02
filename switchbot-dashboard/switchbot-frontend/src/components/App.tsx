import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBackup, fetchMeters, fetchStatus, triggerRefresh } from '../api/client';
import { useDarkMode } from '../hooks/useDarkMode';
import type { Meter, Status, TimeScale } from '../types';
import { isStaleMeter } from '../utils';
import { Controls } from './Controls';
import { ErrorAlert } from './ErrorAlert';
import { Loading } from './Loading';
import { MeterCard } from './MeterCard';
import { Navbar } from './Navbar';
import { RateLimitWarning } from './RateLimitWarning';
import { StaleMetersSection } from './StaleMetersSection';
import { StatusBar } from './StatusBar';

const REFRESH_INTERVAL = 30_000;

interface DashboardData {
  meters: Meter[];
  status: Status;
  lastRefresh: Date;
}

function withContext(message: string) {
  return (error: unknown): never => {
    throw new Error(`${message}: ${error instanceof Error ? error.message : String(error)}`);
  };
}

export default function App() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [timeScale, setTimeScale] = useState<TimeScale>('day');
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const pendingLoad = useRef<AbortController | null>(null);
  const { dark, toggleDarkMode } = useDarkMode();

  const loadDashboard = useCallback(async () => {
    pendingLoad.current?.abort();
    const controller = new AbortController();
    pendingLoad.current = controller;
    const { signal } = controller;
    try {
      const [metersResponse, status] = await Promise.all([
        fetchMeters(signal).catch(withContext('Failed to fetch meters')),
        fetchStatus(signal).catch(withContext('Failed to fetch status')),
      ]);
      if (signal.aborted) return;
      setData({ meters: metersResponse.meters, status, lastRefresh: new Date() });
      setLoadError('');
    } catch (error) {
      if (!signal.aborted) setLoadError(error instanceof Error ? error.message : String(error));
    } finally {
      controller.abort();
      if (pendingLoad.current === controller) pendingLoad.current = null;
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
    const timer = window.setInterval(() => {
      if (!pendingLoad.current) void loadDashboard();
    }, REFRESH_INTERVAL);
    return () => {
      window.clearInterval(timer);
      pendingLoad.current?.abort();
    };
  }, [loadDashboard]);

  async function refresh() {
    setActionError('');
    setRefreshing(true);
    try {
      await triggerRefresh().catch(withContext('Failed to refresh'));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : String(error));
    } finally {
      await loadDashboard();
      setRefreshing(false);
    }
  }

  async function downloadBackup() {
    setActionError('');
    setDownloading(true);
    try {
      const { blob, filename } = await fetchBackup().catch(withContext('Failed to download backup'));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : String(error));
    } finally {
      setDownloading(false);
    }
  }

  const activeMeters: Meter[] = [];
  const staleMeters: Meter[] = [];
  for (const meter of data?.meters ?? []) {
    (isStaleMeter(meter) ? staleMeters : activeMeters).push(meter);
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-gray-100">
      <Navbar connection={loadError ? 'Disconnected' : data ? 'Connected' : 'Connecting'} dark={dark} onToggleDarkMode={toggleDarkMode} />
      <main className="mx-auto max-w-screen-2xl space-y-4 px-4 py-5 sm:px-6">
        <Controls timeScale={timeScale} onTimeScaleChange={setTimeScale} refreshing={refreshing} downloading={downloading} onRefresh={refresh} onBackup={downloadBackup} />
        {data && <StatusBar status={data.status} lastRefresh={data.lastRefresh} />}
        {data?.status.is_rate_limited && <RateLimitWarning remaining={data.status.backoff_remaining} />}
        {loadError && <ErrorAlert message={loadError} />}
        {actionError && <ErrorAlert message={actionError} />}
        {!data && !loadError && <Loading />}
        {data && activeMeters.length > 0 && (
          <section aria-label="Active meters" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeMeters.map((meter) => (
              <MeterCard key={meter.device_id} meter={meter} timeScale={timeScale} lastRefresh={data.lastRefresh} dark={dark} />
            ))}
          </section>
        )}
        <StaleMetersSection meters={staleMeters} />
      </main>
      <footer className="px-4 py-6 text-center text-xs text-gray-600 dark:text-gray-300">
        Temp Master Dashboard v1.0 - Built with React + Vite + Tailwind CSS
      </footer>
    </div>
  );
}
