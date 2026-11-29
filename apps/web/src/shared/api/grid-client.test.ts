import { createGridClient } from './grid-client';
import { gridQuerySchema } from '@magic/contracts';
const original = globalThis.fetch;
const url = process.env.NEXT_PUBLIC_API_URL;
afterEach(() => {
  globalThis.fetch = original;
  if (url === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = url;
});
test('grid transport encodes all controls, validates responses and includes credentials', async () => {
  delete process.env.NEXT_PUBLIC_API_URL;
  const fetch = jest
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({ items: [], total: 0, page: 2 }) });
  globalThis.fetch = fetch;
  const input = gridQuerySchema.parse({
    search: 'a+b@',
    page: 2,
    size: 10,
    direction: 'desc',
    filter: 'admin',
  });
  const signal = new AbortController().signal;
  await expect(createGridClient('accounts')(input, signal)).resolves.toEqual({
    items: [],
    total: 0,
    page: 2,
  });
  expect(fetch).toHaveBeenLastCalledWith(
    'http://localhost:4100/admin/grid/accounts?search=a%2Bb%40&page=2&size=10&direction=desc&filter=admin',
    { credentials: 'include', cache: 'no-store', signal },
  );
  process.env.NEXT_PUBLIC_API_URL = 'https://api.example.test';
  await createGridClient('audit')(input);
  expect(fetch.mock.lastCall?.[0]).toContain('https://api.example.test/admin/grid/audit');
  fetch.mockResolvedValue({ ok: false, status: 403 });
  await expect(createGridClient('products')(input)).rejects.toMatchObject({ status: 403 });
  fetch.mockResolvedValue({ ok: true, json: async () => ({ items: [], total: -1, page: 1 }) });
  await expect(createGridClient('accounts')(input)).rejects.toThrow();
});
