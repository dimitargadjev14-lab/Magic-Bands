import { createCheckoutClient } from './checkout-client';
import {
  checkoutInput,
  checkoutQuote,
  checkoutKey,
  orderRow,
} from '../../../../../test/fixtures/checkout';
import { orderReceipt } from '../../../../api/src/modules/checkout/infrastructure/order.mapper';
afterEach(() => {
  jest.restoreAllMocks();
  delete process.env.NEXT_PUBLIC_API_URL;
});
test('checkout transport validates contracts, includes cookies and keeps receipt capability out of URLs', async () => {
  const fetcher = jest.spyOn(globalThis, 'fetch');
  const client = createCheckoutClient();
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify([])));
  expect(await client.cities()).toEqual([]);
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify([])));
  expect(await client.offices(41)).toEqual([]);
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify(checkoutQuote)));
  expect((await client.quote(checkoutInput)).totalCents).toBe(450);
  fetcher.mockResolvedValue(new Response(JSON.stringify(orderReceipt(orderRow))));
  await client.place({ key: checkoutKey, quoteId: checkoutQuote.id });
  process.env.NEXT_PUBLIC_API_URL = 'https://api.example.test';
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify(orderReceipt(orderRow))));
  await client.receipt(checkoutKey);
  expect(fetcher).toHaveBeenLastCalledWith(
    'https://api.example.test/checkout/receipt',
    expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      body: JSON.stringify({ key: checkoutKey }),
    }),
  );
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify(orderReceipt(orderRow))));
  await client.cancel(checkoutKey);
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify(orderReceipt(orderRow))));
  await client.claim(checkoutKey);
  expect(fetcher).toHaveBeenLastCalledWith(
    'https://api.example.test/checkout/claim',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ key: checkoutKey }) }),
  );
  fetcher.mockResolvedValueOnce(new Response('{}', { status: 409 }));
  await expect(client.quote(checkoutInput)).rejects.toThrow('CHECKOUT_409');
  fetcher.mockResolvedValueOnce(new Response('{}'));
  await expect(client.cities()).rejects.toThrow();
});
