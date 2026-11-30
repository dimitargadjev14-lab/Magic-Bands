import { useState } from 'react';
import { useStore } from 'zustand';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { orderCommandSchema, orderDetailSchema } from '@magic/contracts';
import { createOrdersRepository } from '../api/orders.repository';
import { createOrdersStore } from '../store/orders.store';
export function useOrders(admin: boolean) {
  const [repository] = useState(() => createOrdersRepository(admin));
  const [store] = useState(createOrdersStore);
  const state = useStore(store);
  const client = useQueryClient();
  const scope = ['orders', admin];
  const list = useQuery({
    queryKey: [...scope, 'list', state.input],
    queryFn: ({ signal }) => repository.list(state.input, signal),
    retry: false,
  });
  const detail = useQuery({
    queryKey: [...scope, state.selected],
    enabled: Boolean(state.selected),
    queryFn: ({ signal }) => repository.detail(state.selected, signal),
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: async (override?: { action: 'cancel'; note: string }) => {
      const command = orderCommandSchema.parse({
        key: crypto.randomUUID(),
        revision: orderDetailSchema.parse(detail.data).revision,
        action: override?.action ?? state.action,
        note: override?.note ?? state.note,
        restock: state.action === 'return' && state.restock,
        ...(state.action === 'reconcile' ? { shipmentNumber: state.shipmentNumber } : {}),
      });
      return repository.change(state.selected, command);
    },
    onSettled: () => client.invalidateQueries({ queryKey: scope }),
  });
  return {
    ...state,
    list,
    detail,
    mutation,
    select: (id: string) => {
      mutation.reset();
      state.select(id);
    },
  };
}
