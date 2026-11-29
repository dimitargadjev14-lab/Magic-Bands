import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { CartItem, Delivery, ShippingQuote } from '@magic/contracts';
import { QuoteCartService } from '../../cart/application/quote-cart.service';
import { ShippingGateway } from './shipping.gateway';

@Injectable()
export class ShippingService {
  constructor(
    @Inject(ShippingGateway) private readonly gateway: ShippingGateway,
    @Inject(QuoteCartService) private readonly cart: QuoteCartService,
  ) {}
  cities() {
    return this.gateway.cities();
  }
  offices(cityId: number) {
    return this.gateway.offices(cityId);
  }
  async quote(items: CartItem[], delivery: Delivery): Promise<ShippingQuote> {
    const quote = await this.cart.quote(items);
    if (!quote.valid) throw new BadRequestException('INVALID_CART');
    const weightGrams = items.reduce((weight, item) => weight + item.quantity * 100, 0);
    const result = await this.gateway.calculate(delivery, weightGrams, quote.subtotalCents);
    return {
      ...result,
      currency: 'EUR',
      subtotalCents: quote.subtotalCents,
      weightGrams,
      totalCents: quote.subtotalCents + result.shippingCents,
    };
  }
}
