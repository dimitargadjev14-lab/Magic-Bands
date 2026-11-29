import { useState } from 'react';
import { useStore } from 'zustand';
import { useQuery } from '@tanstack/react-query';
import type { GridKind } from '@magic/contracts';
import { createGridClient } from '../api/grid-client';
import { createGridStore } from './grid.store';
/** Repository is created once per mounted facade; private results remain in Query cache. */
export function useDataGrid<K extends GridKind>(kind: K) {
  const [repository] = useState(() => ({ read: createGridClient(kind) }));
  const [store] = useState(() => createGridStore(kind === 'audit' ? 'desc' : 'asc'));
  const { input, change } = useStore(store);
  const query = useQuery({
    queryKey: ['admin', 'grid', kind, input],
    queryFn: ({ signal }) => repository.read(input, signal),
    retry: false,
  });
  return { input, change, query };
}
