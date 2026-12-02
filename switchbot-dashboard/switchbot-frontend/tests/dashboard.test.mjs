import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false,
  envFile: false,
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
});
after(() => vite.close());

const { fetchMeters, fetchStatus, fetchHistory, triggerRefresh, fetchBackup } = await vite.ssrLoadModule('/src/api/client.ts');
const { formatTimestamp, isStaleMeter, pad2, STALE_METER_THRESHOLD_MS } = await vite.ssrLoadModule('/src/utils.ts');
const { DISPLAY_NAMES, getDisplayName } = await vite.ssrLoadModule('/src/displayNames.ts');

const apiBase = (process.env.VITE_API_URL ?? 'https://snakeroom.fly.dev').replace(/\/+$/, '');
const backupBase = process.env.VITE_API_URL === undefined ? '' : apiBase;

test('meters, status, history and refresh retain their API contract', async (t) => {
  const replies = [
    { meters: [], last_updated: null },
    { configured: false, meters_count: 0, is_rate_limited: false, backoff_remaining: 0, last_api_call: 0, collection_interval: 3600 },
    { history: [{ timestamp: '2025-01-01T00:00:00Z', temperature: 21, humidity: 50, battery: null }], time_scale: 'week', device_id: 'A+B #1', device: null },
    { status: 'ok', message: 'Data collection triggered', meters_count: 0 },
  ];
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(replies.shift()));
  const expected = [...replies];

  assert.deepEqual(await fetchMeters(), expected[0]);
  assert.deepEqual(await fetchStatus(), expected[1]);
  assert.deepEqual(await fetchHistory('A+B #1', 'week'), expected[2]);
  assert.deepEqual(await triggerRefresh(), expected[3]);
  assert.deepEqual(fetch.mock.calls.map(({ arguments: [url, options] }) => [url, options?.method ?? 'GET']), [
    [apiBase + '/api/meters', 'GET'],
    [apiBase + '/api/status', 'GET'],
    [apiBase + '/api/meters/A%2BB%20%231/history?time_scale=week', 'GET'],
    [apiBase + '/api/meters/refresh', 'POST'],
  ]);
});

test('backup returns a Blob and uses the response filename or its legacy fallback', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('database'));
  fetch.mock.mockImplementationOnce(async () => new Response('database', {
    headers: { 'Content-Disposition': 'attachment; filename="snapshot.db"' },
  }));
  const named = await fetchBackup();
  assert.equal(named.filename, 'snapshot.db');
  assert.equal(await named.blob.text(), 'database');
  assert.equal((await fetchBackup()).filename, 'switchbot_backup.db');
  assert.equal(fetch.mock.calls[0].arguments[0], backupBase + '/api/backup');
});

test('API failures preserve HTTP status and request ID even without a JSON body', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    new Response('plain error', { status: 502, headers: { 'X-Request-ID': 'status-456' } }));
  fetch.mock.mockImplementationOnce(async () =>
    Response.json({ detail: 'Internal Server Error', request_id: 'backup-123' }, { status: 500 }));

  await assert.rejects(fetchBackup(), { status: 500, requestId: 'backup-123', message: /HTTP 500.*backup-123/ });
  await assert.rejects(fetchStatus(), { status: 502, requestId: 'status-456', message: /HTTP 502.*status-456/ });
});

test('stale detection includes exactly seven days, missing timestamps, and invalid timestamps', (t) => {
  const now = Date.parse('2025-01-08T00:00:00Z');
  t.mock.method(Date, 'now', () => now);
  assert.equal(isStaleMeter({ last_updated: new Date(now - STALE_METER_THRESHOLD_MS + 1).toISOString() }), false);
  assert.equal(isStaleMeter({ last_updated: new Date(now - STALE_METER_THRESHOLD_MS).toISOString() }), true);
  assert.equal(isStaleMeter({ last_updated: null }), true);
  assert.equal(isStaleMeter({ last_updated: 'invalid' }), true);
});

test('chart formatting and aliases retain the legacy labels', () => {
  const timestamp = '2025-01-05T09:04:00';
  assert.equal(pad2(4), '04');
  assert.equal(formatTimestamp(timestamp, 'hour'), '09:04');
  assert.equal(formatTimestamp(timestamp, 'day'), '09:04');
  assert.equal(formatTimestamp(timestamp, 'week'), 'Sun 09');
  assert.equal(formatTimestamp(timestamp, 'month'), 'Jan 5');
  assert.equal(formatTimestamp(timestamp, 'year'), 'Jan 5');
  assert.equal(Object.keys(DISPLAY_NAMES).length, 23);
  assert.equal(getDisplayName('Bedroom Meter'), '第1蒸留塔 (T-101)');
  assert.equal(getDisplayName('Unknown Meter'), 'Unknown Meter');
  assert.equal(getDisplayName('constructor'), 'constructor');
});
