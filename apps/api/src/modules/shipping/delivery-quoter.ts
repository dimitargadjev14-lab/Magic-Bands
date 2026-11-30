import type { CartItem, Delivery, ShippingQuote } from '@magic/contracts';
export abstract class DeliveryQuoter {
  abstract quote(items: CartItem[], delivery: Delivery): Promise<ShippingQuote>;
}
