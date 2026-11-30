import { createServerClient } from './server-client';
import { serverOrigin } from './server-origin';
import { apiRewrites } from './api-rewrites';

const original = process.env.API_INTERNAL_URL;
const fetch = globalThis.fetch;
afterEach(() => {
  if (original === undefined) delete process.env.API_INTERNAL_URL;
  else process.env.API_INTERNAL_URL = original;
  globalThis.fetch = fetch;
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
