import { createStore } from 'zustand/vanilla';

type CatalogState = { search: string; setSearch: (search: string) => void };
export function createCatalogStore() {
  return createStore<CatalogState>((set) => ({
    search: '',
    setSearch: (search) => set({ search }),
  }));
}
