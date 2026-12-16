import type { Meter, TimeScale } from './api';
import { MeterChart } from './MeterChart';
import { getDisplayName } from './meters';

interface Props {
  meter: Meter;
  timeScale: TimeScale;
  stale?: boolean;
}

export function MeterCard({ meter, timeScale, stale = false }: Props) {
  const updatedAt = meter.last_updated ? new Date(meter.last_updated) : null;
  return (
    <article className="meter-card">
      <div className="meter-heading">
        <h3>{getDisplayName(meter.device_name)}</h3>
        <span className="device-type">{meter.device_type}</span>
      </div>
      {stale && <span className="badge warning" lang="ja">7日以上未更新</span>}
      <dl className="meter-stats">
        <div><dt>Temperature</dt><dd className="temperature">{meter.current_temperature != null ? `${meter.current_temperature} °C` : '—'}</dd></div>
        <div><dt>Humidity</dt><dd>{meter.current_humidity != null ? `${meter.current_humidity}%` : '—'}</dd></div>
        <div><dt>Battery</dt><dd>{meter.battery != null ? `${meter.battery}%` : '—'}</dd></div>
      </dl>
      {stale ? <p className="muted">History not fetched for inactive meters.</p> : <MeterChart deviceId={meter.device_id} timeScale={timeScale} />}
      <p className="meter-updated">
        Last updated:{' '}
        {updatedAt && Number.isFinite(updatedAt.getTime()) ? (
          <time dateTime={updatedAt.toISOString()}>{updatedAt.toLocaleString()}</time>
        ) : 'No data received'}
      </p>
    </article>
  );
}
