/** @jest-environment jsdom */
import { createProductClient } from './product-client';
import { mediaUrl } from '../media/media-url';
import {
  managedProduct,
  productInput,
  productId,
  imageId,
} from '../../../../../test/fixtures/product';
const original = globalThis.fetch;
const base = process.env.NEXT_PUBLIC_API_URL;
afterEach(() => {
  globalThis.fetch = original;
  if (base === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = base;
});
test('product transport reads validated models and writes with credentials, revisions and multipart images', async () => {
  delete process.env.NEXT_PUBLIC_API_URL;
  const fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => [managedProduct] });
  globalThis.fetch = fetch;
  const api = createProductClient(),
    signal = new AbortController().signal;
  expect(await api.list(signal)).toEqual([managedProduct]);
  expect(fetch).toHaveBeenLastCalledWith(
    '/api/admin/products',
    expect.objectContaining({ method: 'GET', signal, credentials: 'include' }),
  );
  expect(mediaUrl(imageId)).toBe('/api/media/' + imageId);
  process.env.NEXT_PUBLIC_API_URL = 'https://api.example.test';
  expect(mediaUrl(imageId)).toBe('https://api.example.test/media/' + imageId);
  fetch.mockResolvedValue({ ok: true, json: async () => managedProduct });
  await createProductClient('http://api.internal:4100').detail(productId);
  expect(fetch).toHaveBeenLastCalledWith(
    'http://api.internal:4100/products/' + productId,
    expect.objectContaining({ method: 'GET' }),
  );
  await api.detail(productId);
  expect(fetch).toHaveBeenLastCalledWith(
    'https://api.example.test/products/' + productId,
    expect.objectContaining({ method: 'GET' }),
  );
  await api.save(productInput);
  expect(fetch).toHaveBeenLastCalledWith(
    'https://api.example.test/admin/products',
    expect.objectContaining({ method: 'POST', body: JSON.stringify(productInput) }),
  );
  await api.save(productInput, { id: productId, revision: 0 });
  expect(fetch).toHaveBeenLastCalledWith(
    'https://api.example.test/admin/products/' + productId,
    expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ product: productInput, revision: 0 }),
    }),
  );
  await api.archive(productId, 0);
  expect(fetch).toHaveBeenLastCalledWith(
    expect.stringContaining('/archive'),
    expect.objectContaining({ body: '{"revision":0}' }),
  );
  fetch.mockResolvedValue({ ok: true, json: async () => ({ id: imageId }) });
  const file = new File(['image'], 'image.png', { type: 'image/png' });
  expect(await api.upload(file)).toEqual({ id: imageId });
  const options = fetch.mock.lastCall?.[1] as RequestInit;
  expect(options.headers).toBeUndefined();
  expect((options.body as FormData).get('file')).toBe(file);
  fetch.mockResolvedValue({ ok: false, status: 409 });
  await expect(api.save(productInput)).rejects.toMatchObject({ status: 409 });
});

test('server product client uses the injected request-scoped transport', async () => {
  const transport = jest.fn().mockResolvedValue({ ok: true, json: async () => managedProduct });
  expect(await createProductClient('http://api.internal', transport).detail(productId)).toEqual(
    managedProduct,
  );
  expect(transport).toHaveBeenCalledWith(
    'http://api.internal/products/' + productId,
    expect.objectContaining({ cache: 'no-store' }),
  );
});
