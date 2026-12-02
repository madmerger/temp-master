export function RateLimitWarning({ remaining }: { remaining: number }) {
  return (
    <div role="status" className="rounded-lg bg-amber-100 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
      <strong>Rate Limited.</strong> SwitchBot API rate limit reached. Retry in {remaining} seconds.
    </div>
  );
}
