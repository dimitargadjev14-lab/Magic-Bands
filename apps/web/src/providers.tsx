'use client';
import { CartProvider } from './features/cart';
import type { Locale } from '@magic/contracts';
import { LanguageProvider } from './shared/i18n/language-provider';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, createAuthRepository } from './features/auth';
import { createIdentityClient } from './shared/api/identity-client';
import { CatalogProvider, createCatalogRepository } from './features/catalog';
import { createBrowserClient } from './shared/api/browser-client';

export function Providers({
  children,
  initialLocale = 'bg',
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [client] = useState(() => new QueryClient());
  const [repository] = useState(() => createCatalogRepository(createBrowserClient()));
  const [auth] = useState(() => createAuthRepository(createIdentityClient()));
  return (
    <LanguageProvider initialLocale={initialLocale}>
      <QueryClientProvider client={client}>
        <AuthProvider repository={auth}>
          <CartProvider>
            <CatalogProvider repository={repository}>{children}</CatalogProvider>
          </CartProvider>
        </AuthProvider>
      </QueryClientProvider>
    </LanguageProvider>
  );
}
