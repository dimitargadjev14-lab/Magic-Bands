import type { ApiClient } from '@magic/api-client';

export function createCatalogRepository(client: ApiClient) {
  return { list: (signal?: AbortSignal) => client.listProducts(signal) };
}
export type CatalogRepository = ReturnType<typeof createCatalogRepository>;
