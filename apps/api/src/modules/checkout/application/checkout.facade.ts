import { Inject, Injectable } from '@nestjs/common';
import type { CheckoutInput, PlaceOrder } from '@magic/contracts';
import { CartQuoter } from '../../cart/public';
import { DeliveryQuoter } from '../../shipping/public';
import { SessionReader } from '../../identity/public';
import { OrderStore } from './order.store';
import * as operations from './checkout.use-cases';
@Injectable()
export class CheckoutFacade {
  private readonly dependencies: {
    store: OrderStore;
    shipping: DeliveryQuoter;
    cart: CartQuoter;
    sessions: SessionReader;
  };
  constructor(
    @Inject(OrderStore) store: OrderStore,
    @Inject(DeliveryQuoter) shipping: DeliveryQuoter,
    @Inject(CartQuoter) cart: CartQuoter,
    @Inject(SessionReader) sessions: SessionReader,
  ) {
    this.dependencies = { store, shipping, cart, sessions };
  }
  quote(input: CheckoutInput, cookie?: string) {
    return operations.quote(this.dependencies, input, cookie);
  }
  place(input: PlaceOrder, cookie?: string) {
    return operations.place(this.dependencies, input, cookie);
  }
  receipt(key: string) {
    return operations.receipt(this.dependencies, key);
  }
  cancel(key: string) {
    return operations.cancel(this.dependencies, key);
  }
}
