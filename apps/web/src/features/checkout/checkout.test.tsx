/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { LanguageSwitcher } from '../../shared/i18n/language-switcher';
import { CartProvider } from '../cart';
import { cartStorageKey } from '../cart/store/cart.store';
import { useAuth } from '../auth';
import { createCheckoutClient } from '../../shared/api/checkout-client';
import CheckoutPage from '../../../app/checkout/page';
import { useCheckout } from './hooks/use-checkout';
import { CheckoutSummary } from './components/checkout-summary';
import { createCheckoutStore, checkoutInput as toInput } from './store/checkout.store';
import { readAttempt } from './store/checkout-attempt';
import {
  checkoutInput,
  checkoutQuote,
  checkoutKey,
  orderRow,
} from '../../../../../test/fixtures/checkout';
import { orderReceipt } from '../../../../api/src/modules/checkout/infrastructure/order.mapper';
jest.mock('../../shared/api/checkout-client', () => ({ createCheckoutClient: jest.fn() }));
jest.mock('../auth', () => ({ useAuth: jest.fn() }));
const city = { id: 41, name: 'София', nameEn: 'Sofia', postCode: '1000' };
const office = {
  code: '1171',
  name: 'Стрелбище',
  nameEn: 'Strelbishte',
  address: 'Кестенова гора 21',
  addressEn: 'Kestenova gora 21',
};
const api = {
  cities: jest.fn(),
  offices: jest.fn(),
  quote: jest.fn(),
  place: jest.fn(),
  receipt: jest.fn(),
  cancel: jest.fn(),
  claim: jest.fn(),
};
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
beforeEach(() => {
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => checkoutKey });
  localStorage.clear();
  sessionStorage.clear();
  document.cookie = 'magic_locale=bg';
  localStorage.setItem(
    cartStorageKey,
    JSON.stringify({
      version: 1,
      items: checkoutInput.cart.items.map((item) => ({ ...item, observedUnitCents: 150 })),
    }),
  );
  for (const fn of Object.values(api)) fn.mockReset();
  api.cities.mockResolvedValue([city]);
  api.offices.mockResolvedValue([office]);
  api.quote.mockResolvedValue({
    ...checkoutQuote,
    expiresAt: new Date(Date.now() + 600000).toISOString(),
  });
  api.place.mockResolvedValue(orderReceipt(orderRow));
  api.receipt.mockRejectedValue(new Error('CHECKOUT_404'));
  api.cancel.mockResolvedValue(orderReceipt({ ...orderRow, status: 'cancelled' }));
  jest.mocked(createCheckoutClient).mockReturnValue(api);
  jest.mocked(useAuth).mockReturnValue({ ready: true, profile: null } as never);
});
afterEach(() => jest.restoreAllMocks());
async function fill() {
  fireEvent.change(screen.getByLabelText('Име и фамилия'), { target: { value: 'Test Buyer' } });
  fireEvent.change(screen.getByLabelText('Имейл'), { target: { value: 'checkout@example.test' } });
  fireEvent.change(screen.getByLabelText('Телефон'), { target: { value: '0888123456' } });
  fireEvent.click(screen.getByRole('combobox', { name: 'Населено място' }));
  fireEvent.click(await screen.findByRole('option', { name: 'София (1000)' }));
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Офис на Еконт' })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('combobox', { name: 'Офис на Еконт' }));
  fireEvent.click(await screen.findByRole('option', { name: /Стрелбище —/ }));
}
test('guest reviews authoritative totals, switches language without losing fields, orders once and cancels', async () => {
  render(
    <>
      <LanguageSwitcher />
      <CheckoutPage />
    </>,
    { wrapper },
  );
  await fill();
  fireEvent.click(screen.getByRole('button', { name: 'Провери цена и доставка' }));
  await screen.findByRole('button', { name: 'Поръчай със задължение за плащане' });
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  expect(screen.getByLabelText('Full name')).toHaveValue('Test Buyer');
  expect(screen.getByRole('button', { name: 'Place order with obligation to pay' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Place order with obligation to pay' }));
  await screen.findByText('MB-000001');
  expect(api.place).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(localStorage.getItem(cartStorageKey))).items).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel order' }));
  await screen.findByText('Cancelled');
  fireEvent.click(screen.getByRole('link', { name: 'Continue shopping' }));
  await screen.findByText('Checkout', { selector: 'h1' });
});
test('address checkout supports fields, prevents changed-form submission and reports retryable provider errors', async () => {
  api.cities.mockRejectedValueOnce(new Error('offline'));
  render(<CheckoutPage />, { wrapper });
  await screen.findByText(/Данните за доставка/);
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  await fill();
  fireEvent.change(screen.getByLabelText('Начин на доставка'), { target: { value: 'address' } });
  fireEvent.change(screen.getByLabelText('Улица / булевард'), { target: { value: 'Витоша' } });
  fireEvent.change(screen.getByLabelText('Номер'), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText('Данни за доставка', { selector: 'input' }), {
    target: { value: 'етаж 2' },
  });
  api.quote.mockRejectedValueOnce(new Error('SHIPPING_UNAVAILABLE'));
  fireEvent.click(screen.getByRole('button', { name: 'Провери цена и доставка' }));
  await screen.findByText(/Действието не завърши/);
  fireEvent.click(screen.getByRole('button', { name: 'Провери цена и доставка' }));
  await screen.findByRole('button', { name: 'Поръчай със задължение за плащане' });
  fireEvent.change(screen.getByLabelText('Номер'), { target: { value: '2' } });
  expect(
    screen.queryByRole('button', { name: 'Поръчай със задължение за плащане' }),
  ).not.toBeInTheDocument();
});
test('lost response resumes same key after refresh, completed attempt is not consumed twice and expired quotes can restart', async () => {
  const attempt = { key: checkoutKey, quoteId: checkoutQuote.id, completed: false };
  sessionStorage.setItem('magic-checkout-guest', JSON.stringify(attempt));
  api.place.mockRejectedValueOnce(new Error('CHECKOUT_409'));
  const view = render(<CheckoutPage />, { wrapper });
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Провери / повтори поръчката' })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Провери / повтори поръчката' }));
  await screen.findByRole('button', { name: 'Нова проверка на количката' });
  expect(api.place).toHaveBeenCalledWith({ key: checkoutKey, quoteId: checkoutQuote.id });
  fireEvent.click(screen.getByRole('button', { name: 'Нова проверка на количката' }));
  await screen.findByLabelText('Име и фамилия');
  view.unmount();
  sessionStorage.setItem('magic-checkout-guest', JSON.stringify(attempt));
  api.receipt.mockResolvedValue(orderReceipt(orderRow));
  const recovered = render(<CheckoutPage />, { wrapper });
  await screen.findByText('MB-000001');
  await waitFor(() =>
    expect(JSON.parse(String(sessionStorage.getItem('magic-checkout-guest'))).completed).toBe(true),
  );
  recovered.unmount();
  render(<CheckoutPage />, { wrapper });
  await screen.findByText('MB-000001');
  expect(api.place).toHaveBeenCalledTimes(1);
});
test('state and storage validation handle unknown schemas, blocked storage and account remounts', async () => {
  expect(readAttempt({ getItem: () => null }, 'k')).toBeNull();
  expect(readAttempt({ getItem: () => '{}' }, 'k')).toBeNull();
  const store = createCheckoutStore();
  store.getState().change({ kind: 'address', street: 'X', number: '1' });
  expect(toInput(store.getState().fields, { items: [] }, 'en').delivery.kind).toBe('address');
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  const view = render(<CheckoutPage />, { wrapper });
  await screen.findByText(/Разреши съхранението/);
  view.unmount();
  jest.restoreAllMocks();
  jest.mocked(useAuth).mockReturnValue({ ready: false, profile: null } as never);
  const loading = render(<CheckoutPage />, { wrapper });
  expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  loading.unmount();
  jest.mocked(useAuth).mockReturnValue({ ready: true, profile: { id: checkoutKey } } as never);
  render(<CheckoutPage />, { wrapper });
  await screen.findByLabelText('Име и фамилия');
});
test('hook handles mutation failure, expired review, cancellation failures and storage errors after receipt', async () => {
  const { result } = renderHook(() => useCheckout('guest'), { wrapper });
  await waitFor(() => expect(result.current.ready).toBe(true));
  act(() =>
    result.current.change({
      name: 'Test Buyer',
      email: 'checkout@example.test',
      phone: '0888123456',
      cityId: 41,
      officeCode: '1171',
    }),
  );
  api.quote.mockResolvedValueOnce({ ...checkoutQuote, expiresAt: new Date(0).toISOString() });
  act(() => result.current.review());
  await waitFor(() => expect(result.current.quote.isSuccess).toBe(true));
  expect(result.current.reviewed).toBeNull();
  api.place.mockRejectedValueOnce(new Error('offline'));
  act(() => result.current.place.mutate());
  await waitFor(() => expect(result.current.place.isError).toBe(true));
  api.cancel.mockRejectedValueOnce(new Error('offline'));
  act(() => result.current.cancel.mutate());
  await waitFor(() => expect(result.current.cancel.isError).toBe(true));
});
test('receipt storage failure is surfaced; facade retries completed attempts without consuming cart again', async () => {
  expect(readAttempt({ getItem: () => '{broken' }, 'key')).toBeNull();
  sessionStorage.setItem(
    'magic-checkout-guest',
    JSON.stringify({ key: checkoutKey, quoteId: checkoutQuote.id, completed: false }),
  );
  api.receipt.mockResolvedValue(orderReceipt(orderRow));
  const write = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota');
  });
  const failed = renderHook(() => useCheckout('guest'), { wrapper });
  await waitFor(() => expect(failed.result.current.storageError).toBe(true));
  failed.unmount();
  write.mockRestore();
  sessionStorage.setItem(
    'magic-checkout-guest',
    JSON.stringify({ key: checkoutKey, quoteId: checkoutQuote.id, completed: true }),
  );
  const completed = renderHook(() => useCheckout('guest'), { wrapper });
  await waitFor(() => expect(completed.result.current.attempt?.completed).toBe(true));
  act(() => completed.result.current.place.mutate());
  await waitFor(() => expect(completed.result.current.place.isSuccess).toBe(true));
  expect(JSON.parse(String(localStorage.getItem(cartStorageKey))).items).toHaveLength(1);
});
test('facade safely reports invalid direct actions before an attempt or quote exists', async () => {
  const { result } = renderHook(() => useCheckout('guest'), { wrapper });
  await waitFor(() => expect(result.current.ready).toBe(true));
  await act(async () => {
    await result.current.receipt.refetch();
  });
  expect(api.receipt).toHaveBeenCalledWith('');
  api.cancel.mockRejectedValueOnce(new Error('CHECKOUT_400'));
  act(() => result.current.cancel.mutate());
  await waitFor(() => expect(result.current.cancel.isError).toBe(true));
  expect(api.cancel).toHaveBeenCalledWith('');
  api.place.mockRejectedValueOnce(new Error('CHECKOUT_400'));
  act(() => result.current.place.mutate());
  await waitFor(() => expect(result.current.place.isError).toBe(true));
  expect(api.place).toHaveBeenCalledWith({ key: checkoutKey, quoteId: '' });
});

test('review displays selected custom loops and colours rather than the base variant label', () => {
  const line = checkoutQuote.lines[0];
  if (!line) throw new Error('fixture');
  render(
    <CheckoutSummary
      value={{
        ...checkoutQuote,
        lines: [
          {
            ...line,
            item: { ...line.item, customization: { loops: 40, colors: ['red', 'blue'] } },
          },
        ],
      }}
    />,
    { wrapper },
  );
  expect(screen.getByText(/40 ластика · Червено, Синьо/)).toBeInTheDocument();
});

test('blocked attempt persistence prevents order submission and failed reset preserves its recovery state', async () => {
  sessionStorage.setItem(
    'magic-checkout-guest',
    JSON.stringify({ key: checkoutKey, quoteId: checkoutQuote.id, completed: true }),
  );
  const { result } = renderHook(() => useCheckout('guest'), { wrapper });
  await waitFor(() => expect(result.current.attempt?.key).toBe(checkoutKey));
  const write = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  act(() => result.current.place.mutate());
  await waitFor(() => expect(result.current.storageError).toBe(true));
  expect(api.place).not.toHaveBeenCalled();
  write.mockRestore();
  jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  act(() => result.current.reset());
  expect(result.current.attempt?.key).toBe(checkoutKey);
});

test.each(['quote', 'place'] as const)(
  'expired session during %s offers inline sign-in and retains fields',
  async (operation) => {
    api[operation].mockRejectedValueOnce(new Error('CHECKOUT_401'));
    render(<CheckoutPage />, { wrapper });
    await fill();
    fireEvent.click(screen.getByRole('button', { name: 'Провери цена и доставка' }));
    if (operation === 'place')
      fireEvent.click(
        await screen.findByRole('button', { name: 'Поръчай със задължение за плащане' }),
      );
    expect(await screen.findByRole('region', { name: 'Влез отново' })).toBeInTheDocument();
    if (operation === 'quote')
      expect(screen.getByLabelText('Име и фамилия')).toHaveValue('Test Buyer');
  },
);
test('failed draft cleanup during receipt recovery retains the pending attempt for a safe retry', async () => {
  sessionStorage.setItem(
    'magic-checkout-guest',
    JSON.stringify({ key: checkoutKey, quoteId: checkoutQuote.id, completed: false }),
  );
  jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  api.receipt.mockResolvedValue(orderReceipt(orderRow));
  const { result } = renderHook(() => useCheckout('guest'), { wrapper });
  await waitFor(() => expect(result.current.receipt.isSuccess).toBe(true));
  await waitFor(() => expect(result.current.storageError).toBe(true));
  expect(result.current.attempt?.completed).toBe(false);
});

test('invalid checkout shows inline errors, focuses a field and does not request a quote', async () => {
  render(<CheckoutPage />, { wrapper });
  const review = await screen.findByRole('button', { name: 'Провери цена и доставка' });
  await waitFor(() => expect(review).toBeEnabled());
  fireEvent.click(review);
  await screen.findByText('Въведи валиден имейл адрес.');
  await waitFor(() => expect(screen.getByLabelText('Име и фамилия')).toHaveFocus());
  expect(api.quote).not.toHaveBeenCalled();
});
test('profile email prefill is editable and saved draft wins on return', async () => {
  const { result, unmount } = renderHook(
    () => useCheckout('profile-owner', 'profile@example.test'),
    { wrapper },
  );
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.fields.email).toBe('profile@example.test');
  act(() => result.current.change({ email: 'delivery@example.test' }));
  unmount();
  const next = renderHook(() => useCheckout('profile-owner', 'profile@example.test'), { wrapper });
  await waitFor(() => expect(next.result.current.ready).toBe(true));
  expect(next.result.current.fields.email).toBe('delivery@example.test');
});
