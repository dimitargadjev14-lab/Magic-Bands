import { BadRequestException } from '@nestjs/common';
import type { CartItem, Delivery, ShippingQuote } from '@magic/contracts';
import type { CartQuoter } from '../../cart/public';
import type { ShippingGateway } from './shipping.gateway';
type Dependencies = { gateway: ShippingGateway; cart: CartQuoter };
export function cities(deps: Dependencies) {
  return deps.gateway.cities();
}
export function offices(deps: Dependencies, cityId: number) {
  return deps.gateway.offices(cityId);
}
export async function quote(
  deps: Dependencies,
  items: CartItem[],
  delivery: Delivery,
): Promise<ShippingQuote> {
  const quote = await deps.cart.quote(items);
  if (!quote.valid) throw new BadRequestException('INVALID_CART');
  const weightGrams = items.reduce((weight, item) => weight + item.quantity * 100, 0);
  const result = await deps.gateway.calculate(delivery, weightGrams, quote.subtotalCents);
  return {
    ...result,
    currency: 'EUR',
    subtotalCents: quote.subtotalCents,
    weightGrams,
    totalCents: quote.subtotalCents + result.shippingCents,
  };
}
