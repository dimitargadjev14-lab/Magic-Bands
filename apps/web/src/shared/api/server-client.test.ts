import { cookies } from 'next/headers';
jest.mock('next/headers', () => ({ cookies: jest.fn() }));
import { createServerClient, serverFetch } from './server-client';
import { serverOrigin } from './server-origin';
import { apiRewrites } from './api-rewrites';

const original = process.env.API_INTERNAL_URL;
const fetch = globalThis.fetch;
const mailEnv = { APP_ENV: process.env.APP_ENV, TEST_MAIL_ORIGIN: process.env.TEST_MAIL_ORIGIN };
afterEach(() => {
  delete process.env.STAGING_ACCESS_MODE;
  for (const [key, value] of Object.entries(mailEnv)) {
    if (value === undefined) Reflect.deleteProperty(process.env, key);
    else process.env[key] = value;
  }
  if (original === undefined) delete process.env.API_INTERNAL_URL;
  else process.env.API_INTERNAL_URL = original;
  globalThis.fetch = fetch;
});
test('test mailbox proxy is opt-in and staging-only', async () => {
  process.env.APP_ENV = 'staging';
  delete process.env.TEST_MAIL_ORIGIN;
  expect(await apiRewrites()).toHaveLength(1);
  process.env.TEST_MAIL_ORIGIN = 'http://mailpit.railway.internal:8025';
  const routes = await apiRewrites();
  expect(routes[1]).toEqual({
    source: '/test-mail',
    destination: 'http://mailpit.railway.internal:8025/test-mail/',
  });
  expect(routes[2]).toEqual({
    source: '/test-mail/:path*',
    destination: 'http://mailpit.railway.internal:8025/test-mail/:path*',
  });
  process.env.APP_ENV = 'production';
  expect(await apiRewrites()).toHaveLength(1);
});
test.each([undefined, 'https://api.example.test/'])(
  'server fetch and fixed proxy target use internal origin %s',
  async (value) => {
    if (value === undefined) delete process.env.API_INTERNAL_URL;
    else process.env.API_INTERNAL_URL = value;
    const origin = value ? 'https://api.example.test' : 'http://127.0.0.1:4100';
    const transport = jest.fn().mockResolvedValue({ ok: true, json: async () => [] });
    globalThis.fetch = transport;
    await expect(createServerClient().listProducts()).resolves.toEqual([]);
    expect(transport).toHaveBeenCalledWith(`${origin}/products`, { signal: undefined });
    await expect(apiRewrites()).resolves.toEqual([
      { source: '/api/:path*', destination: `${origin}/:path*` },
    ]);
  },
);
test.each([
  '/api',
  'ftp://example.test',
  'https://user@example.test',
  'https://:secret@example.test',
  'https://example.test/path',
  'https://example.test?q=1',
  'https://example.test/#fragment',
])('rejects unsafe internal origin %s', (value) => {
  process.env.API_INTERNAL_URL = value;
  expect(serverOrigin).toThrow();
});

test.each([undefined, 'private-token'])(
  'preview SSR forwards only the request session %s without caching',
  async (value) => {
    process.env.STAGING_ACCESS_MODE = 'accounts';
    jest.mocked(cookies).mockResolvedValue({ get: () => (value ? { value } : undefined) } as never);
    const transport = jest.fn().mockResolvedValue({ ok: true, json: async () => [] });
    globalThis.fetch = transport;
    await createServerClient().listProducts();
    const init = transport.mock.calls[0]?.[1];
    expect(init.cache).toBe('no-store');
    expect(init.headers.get('cookie')).toBe(value ? `magic_session=${value}` : null);
  },
);

test('SSR transport also accepts requests with no init and preserves supplied headers', async () => {
  process.env.STAGING_ACCESS_MODE = 'accounts';
  jest.mocked(cookies).mockResolvedValue({ get: () => undefined } as never);
  const transport = jest.fn().mockResolvedValue({ ok: true });
  globalThis.fetch = transport;
  await serverFetch('http://api.test');
  await serverFetch('http://api.test', { headers: { Accept: 'application/json' } });
  expect(transport.mock.calls[1]?.[1].headers.get('accept')).toBe('application/json');
});
