import { createStore } from 'zustand/vanilla';
import { cartItemKey, savedCartSchema } from '@magic/contracts';
import type { SavedCartItem, CartItem } from '@magic/contracts';
export const cartStorageKey = 'magic-cart-v1';
type State = {
  items: SavedCartItem[];
  ready: boolean;
  storageError: boolean;
  add: (item: SavedCartItem) => void;
  quantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  consume: (items: CartItem[]) => void;
};
export function createCartStore() {
  return createStore<State>((set) => ({
    items: [],
    ready: false,
    storageError: false,
    consume: (items) =>
      set((state) => ({
        items: state.items
          .map((item) => ({
            ...item,
            quantity:
              item.quantity -
              (items.find((row) => cartItemKey(row) === cartItemKey(item))?.quantity ?? 0),
          }))
          .filter((item) => item.quantity > 0),
      })),
    add: (item) =>
      set((state) => {
        const key = cartItemKey(item);
        const old = state.items.find((row) => cartItemKey(row) === key);
        const next = old
          ? state.items.map((row) =>
              cartItemKey(row) === key
                ? { ...item, quantity: Math.min(99, row.quantity + item.quantity) }
                : row,
            )
          : [...state.items, item];
        return { items: savedCartSchema.parse({ version: 1, items: next }).items };
      }),
    quantity: (key, quantity) =>
      set((state) => ({
        items: state.items.map((item) =>
          cartItemKey(item) === key
            ? { ...item, quantity: Math.min(99, Math.max(1, Math.trunc(quantity))) }
            : item,
        ),
      })),
    remove: (key) =>
      set((state) => ({ items: state.items.filter((item) => cartItemKey(item) !== key) })),
  }));
}
export function restoreCart(raw: string | null) {
  try {
    return savedCartSchema.parse(JSON.parse(raw ?? '')).items;
  } catch {
    return [];
  }
}
export function connectCartStorage(
  store: ReturnType<typeof createCartStore>,
  storage: Pick<Storage, 'getItem' | 'setItem'>,
) {
  try {
    store.setState({ items: restoreCart(storage.getItem(cartStorageKey)), ready: true });
  } catch {
    store.setState({ ready: true, storageError: true });
  }
  return store.subscribe((state, previous) => {
    if (state.items === previous.items) return;
    try {
      storage.setItem(cartStorageKey, JSON.stringify({ version: 1, items: state.items }));
    } catch {
      store.setState({ storageError: true });
    }
  });
}
