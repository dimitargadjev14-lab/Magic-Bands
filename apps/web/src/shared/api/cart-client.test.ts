import { createCartClient } from './cart-client';
const quote = { lines: [], valid: false, subtotalCents: 0, currency: 'EUR' };
test('quote transport posts only input, propagates abort signal and validates server response', async () => {
  const fetcher = jest.fn().mockResolvedValue({ ok: true, json: async () => quote });
  globalThis.fetch = fetcher;
  const old = process.env.NEXT_PUBLIC_API_URL;
  Reflect.deleteProperty(process.env, 'NEXT_PUBLIC_API_URL');
  await expect(createCartClient().quote([])).resolves.toEqual(quote);
  expect(fetcher).toHaveBeenCalledWith(
    'http://localhost:4100/cart/quote',
    expect.objectContaining({ body: '{"items":[]}', method: 'POST' }),
  );
  process.env.NEXT_PUBLIC_API_URL = 'https://shop.test';
  const signal = new AbortController().signal;
  await createCartClient().quote([], signal);
  expect(fetcher).toHaveBeenLastCalledWith(
    'https://shop.test/cart/quote',
    expect.objectContaining({ signal }),
  );
  fetcher.mockResolvedValueOnce({ ok: false });
  await expect(createCartClient().quote([])).rejects.toThrow('CART_QUOTE_FAILED');
  fetcher.mockResolvedValueOnce({ ok: true, json: async () => ({}) });
  await expect(createCartClient().quote([])).rejects.toThrow();
  if (old === undefined) Reflect.deleteProperty(process.env, 'NEXT_PUBLIC_API_URL');
  else process.env.NEXT_PUBLIC_API_URL = old;
});
