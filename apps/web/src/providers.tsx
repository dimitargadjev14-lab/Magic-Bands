'use client';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CatalogProvider, createCatalogRepository } from './features/catalog';
import { createBrowserClient } from './shared/api/browser-client';

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  const [repository] = useState(() => createCatalogRepository(createBrowserClient()));
  return (
    <QueryClientProvider client={client}>
      <CatalogProvider repository={repository}>{children}</CatalogProvider>
    </QueryClientProvider>
  );
}
