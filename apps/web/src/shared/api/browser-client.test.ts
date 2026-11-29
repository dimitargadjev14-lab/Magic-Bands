/** @jest-environment jsdom */
import { createBrowserClient } from './browser-client';
afterEach(() => {
  delete process.env.NEXT_PUBLIC_API_URL;
});
test.each([undefined, 'https://api.example'])(
  'uses configured URL or local default: %s',
  async (url) => {
    if (url) process.env.NEXT_PUBLIC_API_URL = url;
    const transport = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve([]) });
    globalThis.fetch = transport;
    await expect(createBrowserClient().listProducts()).resolves.toEqual([]);
    expect(transport).toHaveBeenCalledWith(`${url ?? 'http://localhost:4100'}/products`, {
      signal: undefined,
    });
  },
);
