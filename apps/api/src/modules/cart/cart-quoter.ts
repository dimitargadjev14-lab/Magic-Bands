import type { CartItem, CartQuote } from '@magic/contracts';
export abstract class CartQuoter {
  abstract quote(items: CartItem[]): Promise<CartQuote>;
}
