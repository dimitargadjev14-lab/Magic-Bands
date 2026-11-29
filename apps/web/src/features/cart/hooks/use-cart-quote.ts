import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { CartItem } from '@magic/contracts';
import { createCartClient } from '../../../shared/api/cart-client';
import { createCartRepository } from '../api/cart.repository';
export function useCartQuote(items: CartItem[], enabled: boolean) {
  const [repository] = useState(() => createCartRepository(createCartClient()));
  return useQuery({
    queryKey: ['cart-quote', items],
    queryFn: ({ signal }) => repository.quote(items, signal),
    enabled,
    retry: false,
    staleTime: 0,
  });
}
