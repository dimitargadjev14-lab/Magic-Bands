/** @jest-environment jsdom */
import { loadProduct } from './server';
import '@testing-library/jest-dom';
jest.mock('../cart', () => ({ AddToCart: () => null }));
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { LanguageSwitcher } from '../../shared/i18n/language-switcher';
import { createProductClient } from '../../shared/api/product-client';
import { AdminRequestError } from '../../shared/api/admin-client';
import { ProductScreen, productMetadata } from './index';
import { productStructuredData } from './product-metadata';
import {
  managedProduct,
  productInput,
  productId,
  imageId,
} from '../../../../../test/fixtures/product';
import type { ManagedProduct } from '@magic/contracts';
import ProductPage, { generateMetadata } from '../../../app/products/[id]/page';
import { notFound } from 'next/navigation';
jest.mock('../../shared/api/product-client', () => ({ createProductClient: jest.fn() }));
jest.mock('../../shared/i18n/request-locale', () => ({ requestLocale: async () => 'en' }));
jest.mock('next/navigation', () => ({
  notFound: jest.fn(() => {
    throw new Error('NOT_FOUND');
  }),
}));
const detail = jest.fn();
beforeEach(() => {
  detail.mockReset().mockResolvedValue(managedProduct);
  jest.mocked(createProductClient).mockReturnValue({ detail } as never);
});
function setup(initial: ManagedProduct = managedProduct) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <LanguageProvider>
      <QueryClientProvider client={client}>
        <LanguageSwitcher />
        <ProductScreen initial={initial} />
      </QueryClientProvider>
    </LanguageProvider>,
  );
  return client;
}
test('detail variants, images, language and availability are driven by query and local selection', async () => {
  const description = document.createElement('meta');
  description.name = 'description';
  document.head.appendChild(description);
  const product = {
    ...managedProduct,
    images: [imageId],
    variants: [
      ...managedProduct.variants,
      {
        sku: 'ORDER',
        names: { bg: 'По поръчка', en: 'Custom' },
        priceCents: 250,
        fulfillment: 'made_to_order' as const,
        stock: null,
      },
      {
        sku: 'SOLD',
        names: { bg: 'Изчерпан', en: 'Sold' },
        priceCents: 300,
        fulfillment: 'stock' as const,
        stock: 0,
      },
    ],
  };
  detail.mockResolvedValue(product);
  setup(product);
  expect(screen.getByRole('heading', { name: product.names.bg })).toBeInTheDocument();
  expect(screen.getByRole('img')).toHaveAttribute('src', '/api/media/' + imageId);
  expect(screen.getByText('Наличност: 2')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Избери вариант'), { target: { value: 'ORDER' } });
  expect(screen.getByText('Изработка по поръчка')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  expect(screen.getByText('Made to order')).toBeInTheDocument();
  expect(document.title).toBe('Test bracelet — Magic Bands');
  expect(description.content).toBe('Handmade');
  description.remove();
  expect(screen.getByLabelText('Choose a variant')).toHaveValue('ORDER');
  fireEvent.change(screen.getByLabelText('Choose a variant'), { target: { value: 'SOLD' } });
  expect(screen.getByText('Out of stock')).toBeInTheDocument();
  await waitFor(() => expect(detail).toHaveBeenCalledWith(productId, expect.any(AbortSignal)));
});
test('detail errors hide stale data and retry; removed or empty variants recover safely', async () => {
  detail.mockRejectedValueOnce(new Error('offline'));
  const client = setup();
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  expect(await screen.findByRole('heading', { name: managedProduct.names.bg })).toBeInTheDocument();
  detail.mockResolvedValue({
    ...managedProduct,
    variants: [
      {
        sku: 'NEW',
        names: { bg: 'Нов', en: 'New' },
        priceCents: null,
        fulfillment: 'stock',
        stock: null,
      },
    ],
  });
  await act(async () => {
    await client.invalidateQueries({ queryKey: ['product'] });
  });
  expect(await screen.findByText('SKU: NEW')).toBeInTheDocument();
  expect(screen.getByText('Изчерпан')).toBeInTheDocument();
  detail.mockResolvedValue({ ...managedProduct, variants: [] });
  await act(async () => {
    await client.invalidateQueries({ queryKey: ['product'] });
  });
  await waitFor(() =>
    expect(screen.getByLabelText('Избери вариант').querySelectorAll('option')).toHaveLength(0),
  );
});
test('initial empty variants are safe', () => {
  setup({ ...managedProduct, variants: [] });
  expect(screen.getByLabelText('Избери вариант').querySelectorAll('option')).toHaveLength(0);
});
test('server loader validates IDs and distinguishes missing products from network errors', async () => {
  expect(await loadProduct('invalid')).toBeNull();
  expect(detail).not.toHaveBeenCalled();
  detail.mockRejectedValueOnce(new AdminRequestError(404));
  expect(await loadProduct(productId)).toBeNull();
  detail.mockRejectedValueOnce(new AdminRequestError(500));
  await expect(loadProduct(productId)).rejects.toThrow();
  detail.mockRejectedValueOnce(new Error('offline'));
  await expect(loadProduct(productId)).rejects.toThrow('offline');
  expect(await loadProduct(productId)).toEqual(managedProduct);
});
test('server routes provide translated metadata, canonical URLs and genuine not-found handling', async () => {
  const props = { params: Promise.resolve({ id: productId }) };
  expect((await ProductPage(props)).props.initial).toEqual(managedProduct);
  expect(await generateMetadata(props)).toMatchObject({
    title: 'Test bracelet — Magic Bands',
    alternates: { canonical: '/products/' + productId },
  });
  detail.mockRejectedValueOnce(new AdminRequestError(404));
  await expect(ProductPage(props)).rejects.toThrow('NOT_FOUND');
  expect(notFound).toHaveBeenCalled();
  expect(productMetadata(null, 'bg')).toEqual({ robots: { index: false, follow: false } });
});
test('structured data uses real prices and availability and escapes script delimiters', () => {
  const variants = [
    ...productInput.variants,
    {
      sku: 'ZERO',
      names: { bg: 'Б', en: 'B' },
      priceCents: 100,
      fulfillment: 'stock' as const,
      stock: 0,
    },
    {
      sku: 'NULL',
      names: { bg: 'Б', en: 'B' },
      priceCents: 100,
      fulfillment: 'stock' as const,
      stock: null,
    },
    {
      sku: 'ORDER',
      names: { bg: 'Б', en: 'B' },
      priceCents: 200,
      fulfillment: 'made_to_order' as const,
      stock: null,
    },
    {
      sku: 'DRAFT',
      names: { bg: 'Б', en: 'B' },
      priceCents: null,
      fulfillment: 'unspecified' as const,
      stock: null,
    },
    {
      sku: 'UNKNOWN',
      names: { bg: 'Б', en: 'B' },
      priceCents: 200,
      fulfillment: 'unspecified' as const,
      stock: null,
    },
  ];
  const raw = productStructuredData(
    { ...managedProduct, names: { bg: '</script>', en: 'Test' }, variants },
    'bg',
  );
  expect(raw).not.toContain('</script>');
  const data = JSON.parse(raw);
  expect(data.name).toBe('</script>');
  expect(data.offers.map((v: { availability: string }) => v.availability.split('/').pop())).toEqual(
    ['InStock', 'OutOfStock', 'OutOfStock', 'PreOrder'],
  );
  expect(data.offers[0].price).toBe('1.50');
});

import ProductNotFoundPage from '../../../app/products/[id]/not-found';
import { ProductNotFound } from './index';
test('missing product pages remain bilingual and link back to the collection', () => {
  expect(ProductNotFoundPage().type).toBe(ProductNotFound);
  render(
    <LanguageProvider>
      <LanguageSwitcher />
      <ProductNotFound />
    </LanguageProvider>,
  );
  expect(screen.getByText('Продуктът не е намерен или не е публикуван.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  expect(screen.getByText('This product was not found or is unpublished.')).toBeInTheDocument();
});
test('custom products defer price to the selected configuration and do not advertise fixed variant offers', async () => {
  const custom = { ...managedProduct, customizable: true };
  detail.mockResolvedValue(custom);
  setup(custom);
  await screen.findByRole('heading', { name: custom.names.bg });
  expect(document.querySelector('.product-price')).toBeNull();
  expect(JSON.parse(productStructuredData(custom, 'bg')).offers).toEqual([]);
});

import { ProductGallery } from './components/product-gallery';
test('gallery switches thumbnails and falls back safely when available photos change', () => {
  const images = [managedProduct.id, '00000000-0000-4000-8000-000000000002'];
  const { rerender } = render(
    <LanguageProvider>
      <ProductGallery images={images} name="Bracelet" />
    </LanguageProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Снимки 2' }));
  expect(screen.getByRole('button', { name: 'Снимки 2' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('img', { name: 'Bracelet' }).getAttribute('src')).toContain(images[1]);
  rerender(
    <LanguageProvider>
      <ProductGallery images={[managedProduct.id]} name="Bracelet" />
    </LanguageProvider>,
  );
  expect(screen.getByRole('img', { name: 'Bracelet' }).getAttribute('src')).toContain(
    managedProduct.id,
  );
  rerender(
    <LanguageProvider>
      <ProductGallery images={[]} name="Bracelet" />
    </LanguageProvider>,
  );
  expect(screen.queryByRole('img')).toBeNull();
});

test('sharing metadata includes actual product images and canonical product URL', () => {
  expect(productMetadata({ ...managedProduct, images: [imageId] }, 'en').openGraph).toMatchObject({
    url: '/products/' + productId,
    images: [{ url: '/api/media/' + imageId, alt: managedProduct.names.en }],
  });
});
