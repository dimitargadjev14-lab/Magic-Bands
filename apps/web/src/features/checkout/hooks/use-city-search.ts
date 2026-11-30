import { useMemo, useState } from 'react';
import { createStore, useStore } from 'zustand';
import type { ShippingCity } from '@magic/contracts';

export function useCitySearch(cities: ShippingCity[], selectedId: number) {
  const [store] = useState(() =>
    createStore<{ search: string; change: (search: string) => void }>((set) => ({
      search: '',
      change: (search) => set({ search }),
    })),
  );
  const { search, change } = useStore(store);
  const result = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    const matches = cities.filter((city) =>
      `${city.name} ${city.nameEn} ${city.postCode}`.toLocaleLowerCase().includes(term),
    );
    const options = matches.slice(0, 50);
    const selected = cities.find((city) => city.id === selectedId);
    if (selected && !options.includes(selected)) options.unshift(selected);
    return { options, count: matches.length };
  }, [cities, selectedId, search]);
  return { ...result, search, change };
}
