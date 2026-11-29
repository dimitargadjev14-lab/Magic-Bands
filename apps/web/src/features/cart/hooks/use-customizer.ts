import { useState } from 'react';
import { useStore } from 'zustand';
import { cartItemKey } from '@magic/contracts';
import { createCustomizerStore } from '../store/customizer.store';
import type { CartItem, ManagedProduct } from '@magic/contracts';
import { useCartState } from './cart-provider';
import { useCartQuote } from './use-cart-quote';
export function useCustomizer(product: ManagedProduct, sku: string) {
  const cart = useCartState();
  const [store] = useState(createCustomizerStore);
  const { loops, colors, addedKey, addedCount, setLoops, toggleColor, markAdded } = useStore(store);
  const item: CartItem = {
    productId: product.id,
    sku,
    quantity: 1,
    ...(product.customizable ? { customization: { loops, colors } } : {}),
  };
  const enabled = cart.ready && Boolean(sku) && (!product.customizable || colors.length > 0);
  const quote = useCartQuote([item], enabled);
  const line = quote.data?.lines[0];
  const canAdd =
    enabled && quote.isSuccess && !quote.isFetching && quote.data.valid && cart.items.length < 50;
  return {
    loops,
    colors,
    addedCount,
    added: addedKey === cartItemKey(item),
    quote,
    line,
    canAdd,
    ready: cart.ready,
    setLoops,
    toggleColor,
    add: () => {
      if (canAdd && line) {
        cart.add({ ...item, observedUnitCents: line.unitCents });
        markAdded(cartItemKey(item));
      }
    },
  };
}
