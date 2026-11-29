import { createApiClient } from './index';
const product = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Гривна',
  priceCents: 120,
  currency: 'EUR',
};
test('validates response and forwards cancellation', async () => {
  const transport = jest
    .fn<typeof fetch extends (...args: never[]) => infer R ? R : never, Parameters<typeof fetch>>()
    .mockResolvedValue(new Response(JSON.stringify([product])));
  const signal = new AbortController().signal;
  await expect(createApiClient('http://api', transport).listProducts(signal)).resolves.toEqual([
    product,
  ]);
  expect(transport).toHaveBeenCalledWith('http://api/products', { signal });
});
test('rejects HTTP, malformed responses and connection errors', async () => {
  const transport = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
  const client = createApiClient('http://api', transport);
  transport.mockResolvedValueOnce(new Response('', { status: 503 }));
  await expect(client.listProducts()).rejects.toThrow('Каталогът');
  transport.mockResolvedValueOnce(new Response('[{}]'));
  await expect(client.listProducts()).rejects.toThrow();
  transport.mockResolvedValueOnce(new Response('not json'));
  await expect(client.listProducts()).rejects.toThrow();
  transport.mockRejectedValueOnce(new Error('offline'));
  await expect(client.listProducts()).rejects.toThrow('offline');
});
