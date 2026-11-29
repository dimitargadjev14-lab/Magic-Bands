import type { createProductClient } from '../../../shared/api/product-client';
export function createProductRepository(api: ReturnType<typeof createProductClient>) {
  return { detail: api.detail };
}
