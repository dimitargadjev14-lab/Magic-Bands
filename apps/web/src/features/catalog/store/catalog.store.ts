import { createStore } from 'zustand/vanilla';

type CatalogState = {
  search: string;
  setSearch: (search: string) => void;
  category: string;
  setCategory: (category: string) => void;
};
export function createCatalogStore() {
  return createStore<CatalogState>((set) => ({
    search: '',
    category: '',
    setCategory: (category) => set({ category }),
    setSearch: (search) => set({ search }),
  }));
}
