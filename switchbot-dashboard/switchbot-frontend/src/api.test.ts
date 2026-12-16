import { afterEach, expect, it, vi } from 'vitest';
import { downloadBackup, getHistory, getMeters, getStatus, refreshMeters } from './api';

vi.hoisted(() => vi.stubEnv('VITE_API_URL', 'https://meters.example.test'));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('downloads the same-origin backup while using the configured origin for meter requests', async () => {
  vi.useFakeTimers();
  const fetch = vi.fn(async (url: string) => url === '/api/backup'
    ? new Response('test backup', { headers: { 'Content-Disposition': 'attachment; filename="local.db"' } })
    : Response.json({}));
  vi.stubGlobal('fetch', fetch);
  const revokeObjectURL = vi.fn();
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = () => 'blob:backup';
    static revokeObjectURL = revokeObjectURL;
  });
  const downloadName = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloadName(this.download);
  });

  const { signal } = new AbortController();
  await getMeters(signal);
  await getStatus(signal);
  await getHistory('meter 1', 'day', signal);
  await refreshMeters();
  await downloadBackup();

  expect(fetch.mock.calls.map(([url]) => url)).toEqual([
    'https://meters.example.test/api/meters',
    'https://meters.example.test/api/status',
    'https://meters.example.test/api/meters/meter%201/history?time_scale=day',
    'https://meters.example.test/api/meters/refresh',
    '/api/backup',
  ]);
  expect(downloadName).toHaveBeenCalledWith('local.db');
  vi.runOnlyPendingTimers();
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:backup');
});
