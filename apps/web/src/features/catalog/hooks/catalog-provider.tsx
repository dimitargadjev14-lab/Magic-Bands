'use client';
import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { createCatalogStore } from '../store/catalog.store';
import type { CatalogRepository } from '../api/catalog.repository';

type CatalogContextValue = {
  repository: CatalogRepository;
  store: ReturnType<typeof createCatalogStore>;
};
const CatalogContext = createContext<CatalogContextValue | null>(null);
export function CatalogProvider({
  repository,
  children,
}: {
  repository: CatalogRepository;
  children: ReactNode;
}) {
  const [store] = useState(createCatalogStore);
  return (
    <CatalogContext.Provider value={{ repository, store }}>{children}</CatalogContext.Provider>
  );
}
export function useCatalogContext() {
  const context = useContext(CatalogContext);
  if (!context) throw new Error('CatalogProvider is required');
  return context;
}
