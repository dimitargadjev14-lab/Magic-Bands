import { cartItemKey } from '@magic/contracts';
import {
  createCartStore,
  connectCartStorage,
  restoreCart,
  cartStorageKey,
} from './store/cart.store';
import { productId } from '../../../../../test/fixtures/product';
const item = { productId, sku: 'TEST-20', quantity: 1, observedUnitCents: 150 };
test('cart merges identical choices, isolates configurations, bounds quantities and removes by key', () => {
  const store = createCartStore();
  store.getState().add(item);
  store.getState().add({ ...item, sku: 'SECOND' });
  store.getState().add(item);
  expect(store.getState().items[0]?.quantity).toBe(2);
  store.getState().quantity(cartItemKey(item), 100);
  expect(store.getState().items[0]?.quantity).toBe(99);
  store.getState().quantity(cartItemKey(item), 0);
  expect(store.getState().items[0]?.quantity).toBe(1);
  store.getState().add({ ...item, customization: { loops: 20, colors: ['red'] } });
  expect(store.getState().items).toHaveLength(3);
  store.getState().remove(cartItemKey(item));
  expect(store.getState().items).toHaveLength(2);
  expect(() => store.getState().add({ ...item, quantity: -1 })).toThrow();
});
test('versioned persistence validates untrusted storage and handles unavailable storage without losing in-memory cart', () => {
  for (const raw of [
    null,
    '{',
    '{}',
    JSON.stringify({ version: 0, items: [] }),
    JSON.stringify({ version: 1, items: [{ ...item, observedUnitCents: -1 }] }),
  ])
    expect(restoreCart(raw)).toEqual([]);
  const raw = JSON.stringify({ version: 1, items: [item] });
  expect(restoreCart(raw)).toEqual([item]);
  const store = createCartStore();
  const storage = { getItem: jest.fn().mockReturnValue(raw), setItem: jest.fn() };
  const stop = connectCartStorage(store, storage);
  expect(store.getState().ready).toBe(true);
  store.getState().add(item);
  expect(storage.setItem).toHaveBeenCalledWith(
    cartStorageKey,
    JSON.stringify({ version: 1, items: [{ ...item, quantity: 2 }] }),
  );
  storage.setItem.mockImplementation(() => {
    throw new Error('quota');
  });
  store.getState().remove(cartItemKey(item));
  expect(store.getState().storageError).toBe(true);
  stop();
  const blocked = createCartStore();
  connectCartStorage(blocked, {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: jest.fn(),
  });
  expect(blocked.getState()).toMatchObject({ ready: true, storageError: true });
});
test('successful checkout consumes only purchased quantities, preserving later additions and other items', () => {
  const store = createCartStore();
  store.getState().add({ ...item, quantity: 3 });
  store.getState().add({ ...item, sku: 'OTHER' });
  store.getState().consume([{ ...item, quantity: 1 }]);
  expect(store.getState().items[0]?.quantity).toBe(2);
  store.getState().consume([{ ...item, quantity: 2 }]);
  expect(store.getState().items.map((i) => i.sku)).toEqual(['OTHER']);
});
