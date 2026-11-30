import { Inject, Injectable } from '@nestjs/common';
import type { CartItem, Delivery } from '@magic/contracts';
import { CartQuoter } from '../../cart/public';
import { ShippingGateway } from './shipping.gateway';
import * as operations from './shipping.use-cases';
@Injectable()
export class ShippingFacade {
  private readonly dependencies: { gateway: ShippingGateway; cart: CartQuoter };
  constructor(
    @Inject(ShippingGateway) gateway: ShippingGateway,
    @Inject(CartQuoter) cart: CartQuoter,
  ) {
    this.dependencies = { gateway, cart };
  }
  cities() {
    return operations.cities(this.dependencies);
  }
  offices(cityId: number) {
    return operations.offices(this.dependencies, cityId);
  }
  quote(items: CartItem[], delivery: Delivery) {
    return operations.quote(this.dependencies, items, delivery);
  }
}
