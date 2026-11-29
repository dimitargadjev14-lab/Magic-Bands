import type { createProductClient } from '../../../shared/api/product-client';
export function createProductsRepository(client: ReturnType<typeof createProductClient>) {
  return client;
}
