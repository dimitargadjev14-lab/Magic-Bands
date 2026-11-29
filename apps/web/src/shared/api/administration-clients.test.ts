import { createAdminClient, AdminRequestError } from './admin-client';
import { createSettingsClient } from './settings-client';

const originalFetch = globalThis.fetch;
const originalUrl = process.env.NEXT_PUBLIC_API_URL;
afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = originalUrl;
});
test('administration transports validate responses, encode queries and include session credentials', async () => {
  delete process.env.NEXT_PUBLIC_API_URL;
  const fetch = jest
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({ products: 2, activeProducts: 1 }) });
  globalThis.fetch = fetch;
  const api = createAdminClient();
  const signal = new AbortController().signal;
  await expect(api.overview(signal)).resolves.toEqual({ products: 2, activeProducts: 1 });
  expect(fetch).toHaveBeenLastCalledWith(
    'http://localhost:4100/admin/overview',
    expect.objectContaining({ method: 'GET', credentials: 'include', signal, body: undefined }),
  );
  process.env.NEXT_PUBLIC_API_URL = 'https://api.example.test';
  fetch.mockResolvedValue({ ok: true, json: async () => ({ items: [], total: 0, page: 2 }) });
  await api.accounts('a+b@', 2, signal);
  expect(fetch.mock.lastCall?.[0]).toBe(
    'https://api.example.test/admin/accounts?search=a%2Bb%40&page=2',
  );
  fetch.mockResolvedValue({ ok: true, json: async () => [] });
  await expect(api.audit()).resolves.toEqual([]);
  const profile = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'a@example.test',
    role: 'admin',
    locale: 'bg',
  };
  fetch.mockResolvedValue({ ok: true, json: async () => profile });
  await expect(api.changeRole(profile.id, 'admin')).resolves.toEqual(profile);
  expect(fetch).toHaveBeenLastCalledWith(
    expect.stringContaining(profile.id),
    expect.objectContaining({ method: 'PATCH', body: '{"role":"admin"}' }),
  );
  fetch.mockResolvedValue({ ok: false, status: 403 });
  await expect(api.audit()).rejects.toEqual(new AdminRequestError(403));
  fetch.mockResolvedValue({ ok: true, json: async () => ({ products: -1 }) });
  await expect(api.overview()).rejects.toThrow();
});
test('settings transport reads public settings and saves nullable email with authenticated PATCH', async () => {
  delete process.env.NEXT_PUBLIC_API_URL;
  const fetch = jest
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({ contactEmail: null }) });
  globalThis.fetch = fetch;
  const api = createSettingsClient();
  const signal = new AbortController().signal;
  await expect(api.read(signal)).resolves.toEqual({ contactEmail: null });
  expect(fetch).toHaveBeenLastCalledWith(
    'http://localhost:4100/store-settings',
    expect.objectContaining({ method: 'GET', signal, body: undefined }),
  );
  process.env.NEXT_PUBLIC_API_URL = 'https://api.example.test';
  await api.save({ contactEmail: null });
  expect(fetch).toHaveBeenLastCalledWith(
    'https://api.example.test/admin/settings',
    expect.objectContaining({
      method: 'PATCH',
      credentials: 'include',
      body: '{"contactEmail":null}',
    }),
  );
  fetch.mockResolvedValue({ ok: false, status: 401 });
  await expect(api.save({ contactEmail: null })).rejects.toEqual(new AdminRequestError(401));
});
