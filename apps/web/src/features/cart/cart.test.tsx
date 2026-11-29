/** @jest-environment jsdom */
import type { ProductVariant } from '@magic/contracts';
import '@testing-library/jest-dom';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CartItem } from '@magic/contracts';
import { cartItemKey } from '@magic/contracts';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { LanguageSwitcher } from '../../shared/i18n/language-switcher';
import { CartProvider, AddToCart } from './index';
import { useCartState } from './hooks/cart-provider';
import { useCustomizer } from './hooks/use-customizer';
import { cartStorageKey } from './store/cart.store';
import { CartLine } from './components/cart-line';
import CartPage from '../../../app/cart/page';
import { createCartClient } from '../../shared/api/cart-client';
import { managedProduct, productId } from '../../../../../test/fixtures/product';
import { quoteCart, quoteLine } from '../../../../api/src/modules/cart/domain/quote-cart';
jest.mock('../../shared/api/cart-client', () => ({ createCartClient: jest.fn() }));
const item = { productId, sku: 'TEST-20', quantity: 1 };
const custom = {
  ...managedProduct,
  customizable: true,
  variants: [
    {
      ...(managedProduct.variants[0] as ProductVariant),
      fulfillment: 'made_to_order' as const,
      stock: null,
    },
  ],
};
const quote = jest.fn();
function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return (
    <LanguageProvider>
      <QueryClientProvider client={client}>
        <CartProvider>{children}</CartProvider>
      </QueryClientProvider>
    </LanguageProvider>
  );
}
function saved(items = [{ ...item, observedUnitCents: 150 }]) {
  localStorage.setItem(cartStorageKey, JSON.stringify({ version: 1, items }));
}
beforeEach(() => {
  localStorage.clear();
  quote
    .mockReset()
    .mockImplementation(async (items: CartItem[]) => quoteCart(items, [managedProduct]));
  jest.mocked(createCartClient).mockReturnValue({ quote });
});
test('customizer preserves choices across language changes, prices on server and persists distinct configurations', async () => {
  quote.mockImplementation(async (items: CartItem[]) => quoteCart(items, [custom]));
  render(
    <>
      <LanguageSwitcher />
      <AddToCart product={custom} sku="TEST-20" />
      <CartPage />
    </>,
    { wrapper },
  );
  expect(screen.getByRole('button', { name: 'Добави в количката' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Червено' }));
  fireEvent.click(screen.getByRole('button', { name: 'Синьо' }));
  fireEvent.click(screen.getByRole('button', { name: 'Синьо' }));
  fireEvent.click(screen.getByRole('button', { name: '40 ластика' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Добави в количката' })).toBeEnabled(),
  );
  expect(quote).toHaveBeenLastCalledWith(
    [expect.objectContaining({ customization: { loops: 40, colors: ['red'] } })],
    expect.any(AbortSignal),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  expect(screen.getByRole('button', { name: '40 bands' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Red' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
  expect(await screen.findByText('Added to cart.')).toBeInTheDocument();
  await screen.findByText('40 bands · Red');
  expect(JSON.parse(String(localStorage.getItem(cartStorageKey))).items[0]).toMatchObject({
    customization: { loops: 40, colors: ['red'] },
    observedUnitCents: 190,
  });
  fireEvent.click(screen.getByRole('button', { name: '20 bands' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Add to cart' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(2));
});
test('restored cart detects price changes, updates quantity, reports stock errors and removes items', async () => {
  saved([{ ...item, observedUnitCents: 100 }]);
  render(<CartPage />, { wrapper });
  await screen.findByText('Цената е променена. Показана е актуалната цена.');
  fireEvent.click(screen.getByRole('button', { name: 'Увеличи количеството' }));
  await waitFor(() => expect(screen.getByLabelText('Количество')).toHaveTextContent('2'));
  fireEvent.click(screen.getByRole('button', { name: 'Увеличи количеството' }));
  await screen.findByText(/Избраното количество надвишава/);
  fireEvent.click(screen.getByRole('button', { name: 'Намали количеството' }));
  await waitFor(() =>
    expect(screen.queryByText(/Избраното количество надвишава/)).not.toBeInTheDocument(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Провери отново' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Провери отново' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Премахни' }));
  expect(await screen.findByText('Количката е празна.')).toBeInTheDocument();
});
test('quote failure is retryable and archived products remain removable', async () => {
  saved();
  quote.mockRejectedValueOnce(new Error('offline'));
  render(<CartPage />, { wrapper });
  await screen.findByText('Не успяхме да проверим количката. Опитай отново.');
  quote.mockImplementation(async (items: CartItem[]) => quoteCart(items, []));
  fireEvent.click(screen.getByRole('button', { name: 'Провери отново' }));
  await screen.findByText('Този продукт или вариант вече не е достъпен. Премахни го от количката.');
  fireEvent.click(screen.getByRole('button', { name: 'Премахни' }));
  await screen.findByText('Количката е празна.');
});
test('pending quote still permits removal and blocked storage has a visible warning', async () => {
  saved();
  quote.mockImplementation(() => new Promise(() => {}));
  const view = render(<CartPage />, { wrapper });
  await screen.findByText('TEST-20');
  fireEvent.click(screen.getByRole('button', { name: 'Премахни' }));
  await screen.findByText('Количката е празна.');
  view.unmount();
  const getter = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  render(<CartPage />, { wrapper });
  expect(await screen.findByText(/Браузърът не позволява/)).toBeInTheDocument();
  getter.mockRestore();
});
test('normal add retries errors and displays stock failures without adding', async () => {
  quote.mockRejectedValueOnce(new Error('offline'));
  const view = render(<AddToCart product={managedProduct} sku="TEST-20" />, { wrapper });
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'Провери отново' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Добави в количката' })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Добави в количката' }));
  await screen.findByText('Добавено в количката.');
  view.unmount();
  quote.mockImplementation(async (items: CartItem[]) => quoteCart(items, []));
  render(<AddToCart product={managedProduct} sku="TEST-20" />, { wrapper });
  await screen.findByRole('alert');
  expect(screen.getByRole('button', { name: 'Добави в количката' })).toBeDisabled();
});
test('missing context fails clearly; incomplete configuration cannot be added and cart limit is enforced', async () => {
  const error = jest.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => renderHook(useCartState)).toThrow('CartProvider is required');
  error.mockRestore();
  const incomplete = renderHook(() => useCustomizer(custom, ''), { wrapper });
  act(() => incomplete.result.current.add());
  expect(localStorage.getItem(cartStorageKey)).toBeNull();
  incomplete.unmount();
  saved(
    Array.from({ length: 50 }, (_, index) => ({
      ...item,
      sku: 'SKU-' + index,
      observedUnitCents: 150,
    })),
  );
  const full = renderHook(() => useCustomizer(managedProduct, 'TEST-20'), { wrapper });
  await waitFor(() => expect(full.result.current.quote.isSuccess).toBe(true));
  expect(full.result.current.canAdd).toBe(false);
});
test('line caps quantity at 99 and shows invalid configuration without a misleading price-change message', () => {
  const line = {
    ...quoteLine(item, managedProduct),
    item: { ...item, quantity: 99 },
    issue: 'configuration' as const,
  };
  const remove = jest.fn();
  render(<CartLine line={line} observed={1} quantity={jest.fn()} remove={remove} />, { wrapper });
  expect(screen.getByRole('button', { name: 'Увеличи количеството' })).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent('Конфигурацията вече не е валидна.');
  expect(screen.queryByText(/Цената е променена/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Премахни' }));
  expect(remove).toHaveBeenCalled();
  expect(cartItemKey(item)).toContain(productId);
});

test('cart thumbnails use the server product snapshot and link to the matching product', () => {
  const line = quoteLine(item, { ...managedProduct, images: [productId] });
  render(
    <LanguageProvider>
      <CartLine line={line} observed={150} quantity={jest.fn()} remove={jest.fn()} />
    </LanguageProvider>,
  );
  expect(screen.getByRole('img', { name: managedProduct.names.bg }).getAttribute('src')).toContain(
    productId,
  );
  expect(screen.getByRole('link', { name: managedProduct.names.bg })).toHaveAttribute(
    'href',
    '/products/' + productId,
  );
});
