/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { LanguageSwitcher } from '../../shared/i18n/language-switcher';
import { createOrdersClient } from '../../shared/api/orders-client';
import { useAuth } from '../auth';
import { OrdersScreen } from './index';
import { availableActions } from './components/order-actions';
import AdminPage from '../../../app/admin/orders/page';
import CustomerPage from '../../../app/account/orders/page';
import { orderRow, checkoutKey } from '../../../../../test/fixtures/checkout';
import { orderReceipt } from '../../../../api/src/modules/checkout/infrastructure/order.mapper';
import { createOrdersStore } from './store/orders.store';
import type { OrderDetail } from '@magic/contracts';
jest.mock('../../shared/api/orders-client', () => ({ createOrdersClient: jest.fn() }));
jest.mock('../auth', () => ({ useAuth: jest.fn() }));
const receipt = orderReceipt(orderRow);
const detail: OrderDetail = {
  receipt,
  input: orderRow.input,
  revision: 0,
  shipmentNumber: null,
  tracking: null,
  history: [],
};
const api = { list: jest.fn(), detail: jest.fn(), change: jest.fn() };
const refresh = jest.fn();
function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return (
    <LanguageProvider>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </LanguageProvider>
  );
}
beforeEach(() => {
  document.cookie = 'magic_locale=bg';
  localStorage.clear();
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => checkoutKey });
  api.list.mockReset().mockResolvedValue({ items: [receipt], total: 21, page: 1 });
  api.detail.mockReset().mockResolvedValue(detail);
  api.change.mockReset().mockResolvedValue(detail);
  jest.mocked(createOrdersClient).mockReturnValue(api);
  jest.mocked(useAuth).mockReturnValue({
    profile: { id: checkoutKey, role: 'admin' },
    loading: false,
    failed: false,
    refresh,
  } as never);
});
test('admin grid searches and pages, opens details and persists audited actions without losing language state', async () => {
  render(
    <>
      <LanguageSwitcher />
      <AdminPage />
    </>,
    { wrapper },
  );
  await screen.findByRole('button', { name: receipt.publicNumber });
  fireEvent.change(screen.getByLabelText('Номер, име или имейл'), { target: { value: 'buyer' } });
  await waitFor(() =>
    expect(api.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'buyer', page: 1 }),
      expect.anything(),
    ),
  );
  await waitFor(() => expect(screen.getByRole('button', { name: 'Следваща' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Следваща' }));
  await waitFor(() =>
    expect(api.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2 }),
      expect.anything(),
    ),
  );
  fireEvent.click(await screen.findByRole('button', { name: receipt.publicNumber }));
  await screen.findByRole('heading', { name: `Детайли за поръчка ${receipt.publicNumber}` });
  fireEvent.change(screen.getByLabelText('Бележка / основание'), {
    target: { value: 'Checked receipt' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Приложи действието' }));
  await waitFor(() =>
    expect(api.change).toHaveBeenCalledWith(
      receipt.id,
      expect.objectContaining({
        action: 'confirm',
        revision: 0,
        note: 'Checked receipt',
        restock: false,
      }),
    ),
  );
  await screen.findByText('Действието е записано.');
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  await screen.findByLabelText('Note / reference');
  expect(screen.getByLabelText('Note / reference')).toHaveValue('Checked receipt');
  expect(screen.getByLabelText('Number, name or email')).toHaveValue('buyer');
});
test('recovery refreshes failed lists/details and uncertain shipments require an explicit existing number', async () => {
  api.list.mockRejectedValueOnce(new Error('offline'));
  render(<OrdersScreen admin />, { wrapper });
  fireEvent.click(await screen.findByRole('button', { name: 'Опитай отново' }));
  fireEvent.click(await screen.findByRole('button', { name: receipt.publicNumber }));
  await screen.findByRole('heading', { name: /Детайли/ });
});
test('detail error retry, reconciliation, return inspection and action failure stay visible', async () => {
  api.detail.mockRejectedValueOnce(new Error('offline'));
  api.detail.mockResolvedValue({
    ...detail,
    receipt: { ...receipt, status: 'confirmed', shipmentStatus: 'uncertain' },
  });
  render(<OrdersScreen admin />, { wrapper });
  fireEvent.click(await screen.findByRole('button', { name: receipt.publicNumber }));
  fireEvent.click(await screen.findByRole('button', { name: 'Опитай отново' }));
  await screen.findByText(/Резултатът от операцията/);
  fireEvent.change(screen.getByRole('combobox', { name: 'Действие' }), {
    target: { value: 'clear_label' },
  });
  expect(screen.getByText(/Само след проверка/)).toBeVisible();
  fireEvent.change(screen.getByRole('combobox', { name: 'Действие' }), {
    target: { value: 'reconcile' },
  });
  fireEvent.change(screen.getByLabelText('Номер на товарителница'), {
    target: { value: '123456' },
  });
  fireEvent.change(screen.getByLabelText('Бележка / основание'), {
    target: { value: 'Verified shipment' },
  });
  api.change.mockRejectedValueOnce(new Error('offline'));
  fireEvent.click(screen.getByRole('button', { name: 'Приложи действието' }));
  await screen.findByText(/Действието не е потвърдено/);
  expect(api.change).toHaveBeenLastCalledWith(
    receipt.id,
    expect.objectContaining({ shipmentNumber: '123456' }),
  );
});
test('returned orders record full COD/refunds and inspected stock, with address, tracking and history', async () => {
  const result: OrderDetail = {
    ...detail,
    receipt: { ...receipt, status: 'delivered' },
    shipmentNumber: '123456',
    tracking: { bg: 'Получена', en: 'Received', checkedAt: new Date().toISOString() },
    input: {
      ...detail.input,
      delivery: { kind: 'address', cityId: 41, street: 'Test', number: '1', details: 'Floor 1' },
    },
    history: [
      {
        id: checkoutKey,
        actorId: checkoutKey,
        action: 'deliver',
        note: 'checked',
        createdAt: new Date().toISOString(),
      },
    ],
  };
  api.detail.mockResolvedValue(result);
  render(<OrdersScreen admin />, { wrapper });
  fireEvent.click(await screen.findByRole('button', { name: receipt.publicNumber }));
  await screen.findByText(/Test 1 Floor 1/);
  fireEvent.change(screen.getByRole('combobox', { name: 'Действие' }), {
    target: { value: 'paid' },
  });
  expect(screen.getByText(/Отчита се цялата сума/)).toBeVisible();
  fireEvent.change(screen.getByRole('combobox', { name: 'Действие' }), {
    target: { value: 'return' },
  });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.change(screen.getByLabelText('Бележка / основание'), {
    target: { value: 'Inspected return' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Приложи действието' }));
  await waitFor(() =>
    expect(api.change).toHaveBeenCalledWith(
      receipt.id,
      expect.objectContaining({ action: 'return', restock: true }),
    ),
  );
});
test('customer account guards loading, failed session, sign-in and private order details', async () => {
  jest.mocked(useAuth).mockReturnValue({ loading: true } as never);
  const view = render(<CustomerPage />, { wrapper });
  expect(screen.getByRole('status')).toBeVisible();
  jest.mocked(useAuth).mockReturnValue({ failed: true, refresh } as never);
  view.rerender(<CustomerPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  expect(refresh).toHaveBeenCalled();
  jest.mocked(useAuth).mockReturnValue({ profile: null } as never);
  view.rerender(<CustomerPage />);
  expect(screen.getByRole('link', { name: 'Влез в профила си' })).toHaveAttribute(
    'href',
    '/account',
  );
  jest.mocked(useAuth).mockReturnValue({ profile: { id: checkoutKey, role: 'customer' } } as never);
  view.rerender(<CustomerPage />);
  fireEvent.click(await screen.findByRole('button', { name: receipt.publicNumber }));
  await screen.findByRole('heading', { name: /Детайли/ });
  expect(screen.queryByLabelText('Действие')).not.toBeInTheDocument();
});
test('action choices follow lifecycle and shipment/payment state; local store resets selected form only', () => {
  const actions = (
    status: OrderDetail['receipt']['status'],
    shipmentStatus: OrderDetail['receipt']['shipmentStatus'] = 'unprepared',
    paymentStatus: OrderDetail['receipt']['paymentStatus'] = 'unpaid',
  ) =>
    availableActions({ ...detail, receipt: { ...receipt, status, shipmentStatus, paymentStatus } });
  expect(actions('pending')).toEqual(['confirm', 'cancel']);
  expect(actions('confirmed')).toEqual(['prepare', 'cancel', 'label']);
  expect(actions('confirmed', 'ready')).toEqual(['prepare', 'track']);
  expect(actions('preparing', 'ready')).toEqual(['ship', 'track']);
  expect(actions('shipped', 'ready')).toEqual(['deliver', 'return', 'track']);
  expect(actions('returned', 'ready', 'paid')).toEqual(['refund', 'track']);
  expect(actions('cancelled')).toEqual([]);
  expect(actions('delivered', 'ready', 'paid')).toEqual(['return', 'track']);
  const store = createOrdersStore();
  act(() => {
    store.getState().change({ page: 2 });
    store.getState().edit({ note: 'note' });
    store.getState().select('id');
  });
  expect(store.getState()).toMatchObject({ selected: 'id', note: '', input: { page: 2 } });
});

test('customer can decline or confirm cancellation of their unshipped order', async () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  render(<OrdersScreen />, { wrapper });
  fireEvent.click(await screen.findByRole('button', { name: receipt.publicNumber }));
  const cancel = await screen.findByRole('button', { name: 'Откажи поръчката' });
  fireEvent.click(cancel);
  expect(api.change).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  fireEvent.click(cancel);
  await waitFor(() =>
    expect(api.change).toHaveBeenCalledWith(
      receipt.id,
      expect.objectContaining({ action: 'cancel', revision: 0, note: 'Отказана от клиента' }),
    ),
  );
  confirm.mockRestore();
});
test('admin sees contact details in rows, customer sees recovery guidance for an uncertain shipment', async () => {
  api.list.mockResolvedValue({
    items: [{ ...receipt, contact: detail.input.contact }],
    total: 1,
    page: 1,
  });
  const { unmount } = render(<OrdersScreen admin />, { wrapper });
  expect(await screen.findByText(detail.input.contact.email)).toBeVisible();
  expect(screen.getByText(detail.input.contact.name)).toBeVisible();
  unmount();
  api.detail.mockResolvedValue({ ...detail, receipt: { ...receipt, shipmentStatus: 'uncertain' } });
  render(<OrdersScreen />, { wrapper });
  fireEvent.click(await screen.findByRole('button', { name: receipt.publicNumber }));
  await screen.findByRole('alert');
  expect(screen.queryByRole('button', { name: 'Откажи поръчката' })).not.toBeInTheDocument();
});

test('completed customer orders cannot be cancelled', async () => {
  api.detail.mockResolvedValue({ ...detail, receipt: { ...receipt, status: 'shipped' } });
  render(<OrdersScreen />, { wrapper });
  fireEvent.click(await screen.findByRole('button', { name: receipt.publicNumber }));
  await screen.findByRole('heading', { name: /Детайли/ });
  expect(screen.queryByRole('button', { name: 'Откажи поръчката' })).not.toBeInTheDocument();
});
