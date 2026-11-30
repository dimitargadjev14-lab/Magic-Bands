/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { CatalogProvider, CatalogScreen, createCatalogRepository } from './index';
import { useCatalogContext } from './hooks/catalog-provider';
import { createCatalogStore } from './store/catalog.store';

const product = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Лилава гривна',
  priceCents: 120,
  currency: 'EUR' as const,
};
function setup(list = jest.fn().mockResolvedValue([product])) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const repository = createCatalogRepository({ listProducts: list });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <LanguageProvider>
      <QueryClientProvider client={client}>
        <CatalogProvider repository={repository}>{children}</CatalogProvider>
      </QueryClientProvider>
    </LanguageProvider>
  );
  return { ...render(<CatalogScreen />, { wrapper }), list, client };
}
test('loads through repository, filters and recovers from empty results', async () => {
  const { list } = setup();
  expect(screen.getByRole('status')).toHaveTextContent('Зареждане');
  expect(await screen.findByRole('heading', { name: product.name })).toBeInTheDocument();
  expect(list).toHaveBeenCalledWith(expect.any(AbortSignal));
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Цвят за всеки ден.');
  expect(screen.getByRole('link', { name: 'Разгледай колекцията' })).toHaveAttribute(
    'href',
    '#catalog',
  );
  expect(screen.getByText('Илюстрация · снимка предстои')).toBeInTheDocument();
  expect(
    screen.getByRole('heading', { name: 'Малки детайли. Твое настроение.' }),
  ).toBeInTheDocument();
  expect(screen.getByText(/1,20/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'несъществуваща' } });
  expect(screen.getByRole('status')).toHaveTextContent('Няма намерени');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: ' ЛИЛАВА ' } });
  expect(screen.getByRole('heading', { name: product.name })).toBeInTheDocument();
});
test('shows failure and retries via query state', async () => {
  const list = jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue([product]);
  setup(list);
  expect(await screen.findByRole('alert')).toHaveTextContent('Каталогът не може');
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  expect(await screen.findByRole('heading', { name: product.name })).toBeInTheDocument();
  expect(list).toHaveBeenCalledTimes(2);
});
test('supports empty catalogs and independent stores', async () => {
  setup(jest.fn().mockResolvedValue([]));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Няма намерени'));
  const first = createCatalogStore();
  const second = createCatalogStore();
  first.getState().setSearch('private selection');
  expect(second.getState().search).toBe('');
});
test('provider is mandatory', () => {
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  expect(() => renderHook(useCatalogContext)).toThrow('CatalogProvider is required');
  error.mockRestore();
});

import { LanguageSwitcher } from '../../shared/i18n/language-switcher';
test('category filters use stable keys across language changes and real images link to detail pages', async () => {
  const list = jest.fn().mockResolvedValue([
    { ...product, category: { bg: 'Гривни', en: 'Bracelets' }, imageId: product.id },
    { ...product, id: '00000000-0000-4000-8000-000000000002', name: 'Друг' },
  ]);
  const { rerender } = setup(list);
  await screen.findByRole('heading', { name: product.name });
  rerender(
    <>
      <LanguageSwitcher />
      <CatalogScreen />
    </>,
  );
  fireEvent.change(screen.getByLabelText('Категория'), { target: { value: 'Гривни' } });
  expect(screen.queryByRole('heading', { name: 'Друг' })).not.toBeInTheDocument();
  expect(screen.getByRole('img')).toHaveAttribute('src', '/api/media/' + product.id);
  expect(screen.getByRole('link', { name: product.name })).toHaveAttribute(
    'href',
    '/products/' + product.id,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  expect(screen.getByLabelText('Category')).toHaveValue('Гривни');
  expect(screen.getByRole('option', { name: 'Bracelets' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Category'), { target: { value: '' } });
  expect(screen.getByRole('heading', { name: 'Друг' })).toBeInTheDocument();
});

test('catalog sorts the whole collection, paginates and resets page when filters change', async () => {
  setup(
    jest.fn().mockResolvedValue(
      Array.from({ length: 13 }, (_, index) => ({
        ...product,
        id: String(index),
        name: `Bracelet ${String(index).padStart(2, '0')}`,
        priceCents: index * 100,
      })),
    ),
  );
  await screen.findByRole('heading', { name: 'Bracelet 00' });
  expect(screen.queryByRole('heading', { name: 'Bracelet 12' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Следваща' }));
  expect(screen.getByRole('heading', { name: 'Bracelet 12' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Предишна' }));
  fireEvent.change(screen.getByLabelText('Подредба'), { target: { value: 'priceDesc' } });
  expect(screen.getAllByRole('heading', { level: 3 })[0]).toHaveTextContent('Bracelet 12');
  fireEvent.change(screen.getByLabelText('Подредба'), { target: { value: 'priceAsc' } });
  expect(screen.getAllByRole('heading', { level: 3 })[0]).toHaveTextContent('Bracelet 00');
  fireEvent.click(screen.getByRole('button', { name: 'Следваща' }));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Bracelet 00' } });
  expect(screen.getByText('Страница 1')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Bracelet 00' })).toBeInTheDocument();
});

test('localized product names never reorder the catalog and equal names use stable IDs', async () => {
  document.cookie = 'magic_locale=bg';
  const list = jest.fn().mockResolvedValue([
    {
      ...product,
      id: '00000000-0000-4000-8000-000000000002',
      translations: { bg: 'Еднакво', en: 'Alpha' },
    },
    { ...product, translations: { bg: 'Еднакво', en: 'Zulu' } },
  ]);
  const { rerender } = setup(list);
  await screen.findAllByRole('heading', { name: 'Еднакво' });
  const before = screen
    .getAllByRole('link', { name: 'Еднакво' })
    .map((link) => link.getAttribute('href'));
  rerender(
    <>
      <LanguageSwitcher />
      <CatalogScreen />
    </>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  const after = screen
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.querySelector('a')?.getAttribute('href'));
  expect(after).toEqual(before);
});
