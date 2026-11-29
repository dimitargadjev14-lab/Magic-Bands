import { randomUUID } from 'node:crypto';
import { ConflictException, Inject, Injectable } from '@nestjs/common';
import type { CheckoutInput, PlaceOrder } from '@magic/contracts';
import { QuoteCartService } from '../../cart/application/quote-cart.service';
import { ShippingService } from '../../shipping/application/shipping.service';
import { SessionService } from '../../identity/application/session.service';
import { OrderStore } from './order.store';

@Injectable()
export class CheckoutService {
  constructor(
    @Inject(OrderStore) private readonly store: OrderStore,
    @Inject(ShippingService) private readonly shipping: ShippingService,
    @Inject(QuoteCartService) private readonly cart: QuoteCartService,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}
  private async customer(cookie?: string) {
    return cookie?.includes('magic_session=')
      ? (await this.sessions.authenticate(cookie)).id
      : null;
  }
  async quote(input: CheckoutInput, cookie?: string) {
    const customerId = await this.customer(cookie);
    const shipping = await this.shipping.quote(input.cart.items, input.delivery);
    const cart = await this.cart.quote(input.cart.items);
    if (!cart.valid || cart.subtotalCents !== shipping.subtotalCents)
      throw new ConflictException('CART_CHANGED');
    const quote = {
      ...shipping,
      id: randomUUID(),
      lines: cart.lines,
      expiresAt: new Date(Date.now() + 10 * 60000).toISOString(),
    };
    await this.store.saveQuote({ input, quote, customerId });
    return quote;
  }
  async place(input: PlaceOrder, cookie?: string) {
    return this.store.place(input, await this.customer(cookie));
  }
  receipt(key: string) {
    return this.store.receipt(key);
  }
  cancel(key: string) {
    return this.store.cancel(key);
  }
}
