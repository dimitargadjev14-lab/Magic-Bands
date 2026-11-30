import { randomUUID } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import type { CheckoutInput, PlaceOrder } from '@magic/contracts';
import type { CartQuoter } from '../../cart/public';
import type { DeliveryQuoter } from '../../shipping/public';
import type { SessionReader } from '../../identity/public';
import type { OrderStore } from './order.store';
type Dependencies = {
  store: OrderStore;
  shipping: DeliveryQuoter;
  cart: CartQuoter;
  sessions: SessionReader;
};
async function customer(deps: Dependencies, cookie?: string) {
  return cookie?.includes('magic_session=') ? (await deps.sessions.authenticate(cookie)).id : null;
}
export async function quote(deps: Dependencies, input: CheckoutInput, cookie?: string) {
  const customerId = await customer(deps, cookie);
  const shipping = await deps.shipping.quote(input.cart.items, input.delivery);
  const cart = await deps.cart.quote(input.cart.items);
  if (!cart.valid || cart.subtotalCents !== shipping.subtotalCents)
    throw new ConflictException('CART_CHANGED');
  const quote = {
    ...shipping,
    id: randomUUID(),
    lines: cart.lines,
    expiresAt: new Date(Date.now() + 10 * 60000).toISOString(),
  };
  await deps.store.saveQuote({ input, quote, customerId });
  return quote;
}
export async function place(deps: Dependencies, input: PlaceOrder, cookie?: string) {
  return deps.store.place(input, await customer(deps, cookie));
}
export function receipt(deps: Dependencies, key: string) {
  return deps.store.receipt(key);
}
export function cancel(deps: Dependencies, key: string) {
  return deps.store.cancel(key);
}
