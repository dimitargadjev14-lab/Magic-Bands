import { useCartState } from './cart-provider';
import { useCartQuote } from './use-cart-quote';
export function useCart() {
  const state = useCartState();
  const items = state.items.map(({ observedUnitCents: _price, ...item }) => item);
  const quote = useCartQuote(items, state.ready && items.length > 0);
  return { ...state, quote };
}
