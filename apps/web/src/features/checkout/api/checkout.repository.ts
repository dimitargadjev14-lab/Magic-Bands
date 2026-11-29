import type { createCheckoutClient } from '../../../shared/api/checkout-client';
export function createCheckoutRepository(client: ReturnType<typeof createCheckoutClient>) {
  return { ...client };
}
