import { createStore } from 'zustand/vanilla';
import { gridQuerySchema } from '@magic/contracts';
import type { GridQuery } from '@magic/contracts';
export function createGridStore(direction: GridQuery['direction'] = 'asc') {
  return createStore<{ input: GridQuery; change: (patch: Partial<GridQuery>) => void }>((set) => ({
    input: gridQuerySchema.parse({ direction }),
    change: (patch) =>
      set((state) => ({ input: { ...state.input, ...patch, page: patch.page ?? 1 } })),
  }));
}
