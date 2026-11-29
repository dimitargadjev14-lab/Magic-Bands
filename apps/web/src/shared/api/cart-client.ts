import { cartQuoteSchema } from '@magic/contracts';
import type { CartItem } from '@magic/contracts';
export function createCartClient() {
  return {
    quote: async (items: CartItem[], signal?: AbortSignal) => {
      const response = await fetch(
        (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4100') + '/cart/quote',
        {
          method: 'POST',
          cache: 'no-store',
          signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items }),
        },
      );
      if (!response.ok) throw new Error('CART_QUOTE_FAILED');
      return cartQuoteSchema.parse(await response.json());
    },
  };
}
