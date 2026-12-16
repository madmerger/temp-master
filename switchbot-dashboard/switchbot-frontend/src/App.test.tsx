import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';

vi.hoisted(() => vi.stubEnv('VITE_API_URL', ''));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('renders the existing API payload, fetches history only for active meters, and changes time range', async () => {
  const active = {
    device_id: 'meter 1', device_name: 'Bedroom Meter', device_type: 'Meter',
    current_temperature: 24.5, current_humidity: 0, battery: 90, last_updated: new Date().toISOString(),
  };
  const stale = { ...active, device_id: 'old-meter', device_name: 'Living Meter', last_updated: null };
  const fetch = vi.fn(async (url: string) => {
    if (url === '/api/meters') return Response.json({ meters: [active, stale], last_updated: active.last_updated });
    if (url === '/api/status') return Response.json({
      configured: true, meters_count: 2, is_rate_limited: true, backoff_remaining: 20,
    });
    if (url.startsWith('/api/meters/meter%201/history?')) return Response.json({ history: [] });
    return new Response(null, { status: 404 });
  });
  vi.stubGlobal('fetch', fetch);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const user = userEvent.setup();
  render(<QueryClientProvider client={client}><App /></QueryClientProvider>);

  expect(await screen.findByRole('heading', { name: '第1蒸留塔 (T-101)' })).toBeVisible();
  expect(screen.getByRole('heading', { name: '第2蒸留塔 (T-102)' })).toBeVisible();
  expect(screen.getByText('7日以上未更新')).toBeVisible();
  expect(screen.getAllByText('24.5 °C')).toHaveLength(2);
  expect(screen.getAllByText('0%')).toHaveLength(2);
  expect(await screen.findByText(/Retry in 20 seconds/)).toBeVisible();
  expect(await screen.findByText('No readings for this time range.')).toBeVisible();
  expect(fetch).toHaveBeenCalledWith('/api/meters/meter%201/history?time_scale=day', expect.anything());

  await user.selectOptions(screen.getByLabelText('Time range'), 'week');
  await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/meters/meter%201/history?time_scale=week', expect.anything()));
  expect(fetch.mock.calls.some(([url]) => url.includes('old-meter/history'))).toBe(false);
});
