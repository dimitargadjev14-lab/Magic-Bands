import { managedProductSchema, mediaResultSchema } from '@magic/contracts';
import type { ProductInput } from '@magic/contracts';
import { AdminRequestError } from './admin-client';
export function createProductClient(origin?: string, transport: typeof fetch = globalThis.fetch) {
  async function request(path: string, method: string, body?: unknown, signal?: AbortSignal) {
    const multipart = body instanceof FormData;
    const response = await transport((origin ?? process.env.NEXT_PUBLIC_API_URL ?? '/api') + path, {
      method,
      credentials: 'include',
      cache: 'no-store',
      signal,
      headers: multipart ? undefined : { 'Content-Type': 'application/json' },
      body: multipart ? body : body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new AdminRequestError(response.status);
    return response.json();
  }
  return {
    list: async (signal?: AbortSignal) =>
      managedProductSchema
        .array()
        .parse(await request('/admin/products', 'GET', undefined, signal)),
    detail: async (id: string, signal?: AbortSignal) =>
      managedProductSchema.parse(
        await request('/products/' + encodeURIComponent(id), 'GET', undefined, signal),
      ),
    save: async (product: ProductInput, target?: { id: string; revision: number }) =>
      managedProductSchema.parse(
        await request(
          '/admin/products' + (target ? '/' + target.id : ''),
          target ? 'PATCH' : 'POST',
          target ? { product, revision: target.revision } : product,
        ),
      ),
    archive: (id: string, revision: number) =>
      request('/admin/products/' + id + '/archive', 'POST', { revision }),
    upload: async (file: File) => {
      const body = new FormData();
      body.append('file', file);
      return mediaResultSchema.parse(await request('/admin/media', 'POST', body));
    },
  };
}
