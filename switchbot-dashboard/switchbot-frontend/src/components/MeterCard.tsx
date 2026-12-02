import { useEffect, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fetchHistory } from '../api/client';
import { getDisplayName } from '../displayNames';
import type { HistoryEntry, Meter, TimeScale } from '../types';
import { formatTimestamp } from '../utils';

interface HistoryProps {
  deviceId: string;
  timeScale: TimeScale;
  lastRefresh: Date;
  dark: boolean;
}

type HistoryState =
  | { kind: 'loading' }
  | { kind: 'ready'; entries: HistoryEntry[] }
  | { kind: 'error' };

function TemperatureChart({ deviceId, timeScale, lastRefresh, dark }: HistoryProps) {
  const [history, setHistory] = useState<HistoryState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    async function loadHistory() {
      try {
        const { history: entries } = await fetchHistory(deviceId, timeScale, controller.signal);
        if (!controller.signal.aborted) setHistory({ kind: 'ready', entries });
      } catch {
        if (!controller.signal.aborted) setHistory({ kind: 'error' });
      }
    }
    void loadHistory();
    return () => controller.abort();
  }, [deviceId, timeScale, lastRefresh]);

  const palette = {
    axes: dark ? '#cbd5e1' : '#475569',
    grid: dark ? '#475569' : '#e2e8f0',
    tooltip: dark ? '#111827' : '#fff',
    temperature: dark ? '#fca5a5' : '#b91c1c',
    activeDot: dark ? '#7dd3fc' : '#0369a1',
  };

  if (history.kind !== 'ready' || history.entries.length === 0) {
    const message = history.kind === 'loading' ? 'Loading temperature history...'
      : history.kind === 'error' ? 'Failed to fetch temperature history.'
      : 'No temperature history for this range.';
    return <p className="grid h-[200px] place-items-center text-sm text-gray-600 dark:text-gray-300">{message}</p>;
  }

  const format = (timestamp: string) => formatTimestamp(timestamp, timeScale);
  return (
    <div className="h-[200px] min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={history.entries} margin={{ top: 8, right: 12 }}>
          <CartesianGrid stroke={palette.grid} />
          <XAxis dataKey="timestamp" tickFormatter={format} stroke={palette.axes} tick={{ fontSize: 11 }} minTickGap={20} />
          <YAxis tickFormatter={(value: number) => `${value}°`} stroke={palette.axes} tick={{ fontSize: 11 }} width={38} domain={['auto', 'auto']} />
          <Tooltip
            labelFormatter={(label) => typeof label === 'string' ? format(label) : label}
            formatter={(value) => [typeof value === 'number' ? `${value.toFixed(1)}°C` : '', 'Temperature']}
            contentStyle={{ backgroundColor: palette.tooltip, borderColor: palette.grid, borderRadius: 8, color: palette.axes }}
            itemStyle={{ color: palette.temperature }}
            cursor={{ stroke: palette.axes }}
          />
          <Line
            type="monotone"
            dataKey="temperature"
            name="Temperature (C)"
            stroke={palette.temperature}
            strokeWidth={2}
            dot={history.entries.length <= 100 ? { r: 3, fill: palette.temperature } : false}
            activeDot={{ r: 5, fill: palette.activeDot }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

type MeterCardProps = { meter: Meter } & (
  | { stale: true }
  | ({ stale?: false } & Omit<HistoryProps, 'deviceId'>)
);

export function MeterCard(props: MeterCardProps) {
  const { meter, stale } = props;
  const name = getDisplayName(meter.device_name);
  return (
    <article className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{name}</h3>
          {stale && <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">7日以上未更新</span>}
        </div>
        <span className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-700 dark:bg-gray-700 dark:text-gray-200">{meter.device_type}</span>
      </header>
      <div className="my-3 flex flex-wrap gap-2 text-sm font-semibold">
        {meter.current_temperature != null && (
          <span aria-label="Temperature" className="rounded-md bg-red-100 px-2 py-1 text-red-900 dark:bg-red-950 dark:text-red-200">{meter.current_temperature}°C</span>
        )}
        {meter.current_humidity != null && (
          <span aria-label="Humidity" className="rounded-md bg-blue-100 px-2 py-1 text-blue-900 dark:bg-blue-950 dark:text-blue-200">{meter.current_humidity}%</span>
        )}
        {meter.battery != null && (
          <span aria-label="Battery" className="rounded-md bg-emerald-100 px-2 py-1 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{meter.battery}%</span>
        )}
      </div>
      {props.stale ? (
        <p className="text-sm text-amber-800 dark:text-amber-200">履歴データの取得対象外</p>
      ) : (
        <TemperatureChart key={props.timeScale} deviceId={meter.device_id} timeScale={props.timeScale} lastRefresh={props.lastRefresh} dark={props.dark} />
      )}
      {meter.last_updated ? (
        <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">Last updated: {new Date(meter.last_updated).toLocaleString()}</p>
      ) : stale && (
        <p className="mt-2 text-sm text-amber-800 dark:text-amber-200">値がありません（データ未受信）</p>
      )}
    </article>
  );
}
