import type { Meter } from '../types';
import { MeterCard } from './MeterCard';

export function StaleMetersSection({ meters }: { meters: Meter[] }) {
  if (meters.length === 0) return null;

  return (
    <section aria-labelledby="stale-meters-title" className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40">
      <h2 id="stale-meters-title" className="font-semibold text-amber-900 dark:text-amber-200">
        <span aria-hidden="true">⚠ </span>未更新のメーター
      </h2>
      <p className="mb-3 mt-1 text-sm text-amber-800 dark:text-amber-200">1週間以上更新されていないデバイス</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {meters.map((meter) => <MeterCard key={meter.device_id} meter={meter} stale />)}
      </div>
    </section>
  );
}
