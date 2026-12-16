import { useQuery } from '@tanstack/react-query';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getHistory, POLL_INTERVAL, type TimeScale } from './api';

const tickFormats: Record<TimeScale, Intl.DateTimeFormatOptions> = {
  hour: { hour: '2-digit', minute: '2-digit' },
  day: { hour: '2-digit', minute: '2-digit' },
  week: { weekday: 'short', hour: 'numeric' },
  month: { month: 'short', day: 'numeric' },
  year: { month: 'short', day: 'numeric' },
};

export function MeterChart({ deviceId, timeScale }: { deviceId: string; timeScale: TimeScale }) {
  const history = useQuery({
    queryKey: ['meters', deviceId, 'history', timeScale],
    queryFn: ({ signal }) => getHistory(deviceId, timeScale, signal),
    refetchInterval: POLL_INTERVAL,
  });
  if (history.isPending) return <p className="chart-message" role="status">Loading temperature history…</p>;

  const data = history.data?.history.map((reading) => ({
    ...reading,
    timestamp: Date.parse(reading.timestamp),
  }));
  const ticks = new Intl.DateTimeFormat(undefined, tickFormats[timeScale]);

  return (
    <>
      {history.isError && <p className="chart-message error-text" role="alert">Could not load history: {history.error.message}</p>}
      {data?.length ? (
        <div className="chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 10, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 4" />
              <XAxis
                dataKey="timestamp"
                tickFormatter={(value: number) => ticks.format(value)}
                tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                stroke="var(--chart-grid)"
                minTickGap={18}
              />
              <YAxis
                width={42}
                tickFormatter={(value: number) => `${value}°`}
                domain={['auto', 'auto']}
                tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                stroke="var(--chart-grid)"
              />
              <Tooltip
                labelFormatter={(label) => new Date(Number(label)).toLocaleString()}
                formatter={(value) => [`${Number(value).toFixed(1)} °C`, 'Temperature']}
                contentStyle={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  borderRadius: '8px',
                  color: 'var(--text)',
                }}
                labelStyle={{ color: 'var(--text)' }}
                itemStyle={{ color: 'var(--text)' }}
                cursor={{ stroke: 'var(--chart-axis)' }}
              />
              <Line
                type="monotone"
                dataKey="temperature"
                stroke="var(--temperature)"
                strokeWidth={2}
                dot={data.length === 1}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : !history.isError && <p className="chart-message">No readings for this time range.</p>}
    </>
  );
}
