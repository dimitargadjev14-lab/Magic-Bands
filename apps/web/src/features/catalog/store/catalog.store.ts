import { createStore } from 'zustand/vanilla';

type CatalogState = {
  page: number;
  sort: 'name' | 'priceAsc' | 'priceDesc';
  setPage: (page: number) => void;
  setSort: (sort: CatalogState['sort']) => void;
  search: string;
  setSearch: (search: string) => void;
  category: string;
  setCategory: (category: string) => void;
};
export function createCatalogStore() {
  return createStore<CatalogState>((set) => ({
    page: 1,
    sort: 'name',
    setPage: (page) => set({ page }),
    setSort: (sort) => set({ sort, page: 1 }),
    search: '',
    category: '',
    setCategory: (category) => set({ category, page: 1 }),
    setSearch: (search) => set({ search, page: 1 }),
  }));
}
