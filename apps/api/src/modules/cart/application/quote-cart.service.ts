import { Inject, Injectable } from '@nestjs/common';
import type { CartItem } from '@magic/contracts';
import { CartStore } from './cart.store';
import { quoteCart } from '../domain/quote-cart';
@Injectable()
export class QuoteCartService {
  constructor(@Inject(CartStore) private readonly store: CartStore) {}
  async quote(items: CartItem[]) {
    return quoteCart(
      items,
      await this.store.products([...new Set(items.map((item) => item.productId))]),
    );
  }
}
