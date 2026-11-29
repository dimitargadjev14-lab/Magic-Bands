'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { connectCartStorage, createCartStore } from '../store/cart.store';
const Context = createContext<ReturnType<typeof createCartStore> | null>(null);
export function CartProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createCartStore);
  useEffect(
    () =>
      connectCartStorage(store, {
        getItem: (key) => window.localStorage.getItem(key),
        setItem: (key, value) => window.localStorage.setItem(key, value),
      }),
    [store],
  );
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function useCartState() {
  const store = useContext(Context);
  if (!store) throw new Error('CartProvider is required');
  return useStore(store);
}
