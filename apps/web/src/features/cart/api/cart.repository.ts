import type { createCartClient } from '../../../shared/api/cart-client';
export function createCartRepository(client: ReturnType<typeof createCartClient>) {
  return { quote: client.quote };
}
