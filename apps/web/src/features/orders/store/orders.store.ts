import { createStore } from 'zustand/vanilla';
import { gridQuerySchema } from '@magic/contracts';
import type { GridQuery, OrderCommand } from '@magic/contracts';
type Fields = {
  selected: string;
  action: OrderCommand['action'];
  note: string;
  shipmentNumber: string;
  restock: boolean;
};
const initial: Fields = {
  selected: '',
  action: 'confirm',
  note: '',
  shipmentNumber: '',
  restock: false,
};
export function createOrdersStore() {
  return createStore<
    Fields & {
      input: GridQuery;
      change: (patch: Partial<GridQuery>) => void;
      edit: (patch: Partial<Fields>) => void;
      select: (id: string) => void;
    }
  >((set) => ({
    ...initial,
    input: gridQuerySchema.parse({ direction: 'desc' }),
    change: (patch) =>
      set((state) => ({ input: { ...state.input, ...patch, page: patch.page ?? 1 } })),
    edit: (patch) => set(patch),
    select: (selected) => set({ ...initial, selected }),
  }));
}
