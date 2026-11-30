import 'reflect-metadata';
import { ManagementFacade } from './application/management.facade';
import type { ManagementStore } from './application/management.store';
import { ManagementController, CustomerOrdersController } from './api/management.controller';
import { OrdersModule } from './orders.module';
import { orderId, checkoutKey } from '../../../../../test/fixtures/checkout';
import type { AuthenticatedRequest } from '../identity/api/auth.guard';
const store = { list: jest.fn(), detail: jest.fn(), change: jest.fn() };
const service = new ManagementFacade(store as unknown as ManagementStore);
const request = { profile: { id: checkoutKey } } as AuthenticatedRequest;
test('management validates inputs and preserves authenticated audience', async () => {
  expect(new OrdersModule()).toBeInstanceOf(OrdersModule);
  const admin = new ManagementController(service),
    customer = new CustomerOrdersController(service);
  await admin.list({});
  await customer.list({}, request);
  expect(store.list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }), {
    customerId: checkoutKey,
  });
  await admin.detail(orderId);
  expect(store.detail).toHaveBeenLastCalledWith(orderId, { admin: true });
  await customer.detail(orderId, request);
  expect(store.detail).toHaveBeenLastCalledWith(orderId, { customerId: checkoutKey });
  await admin.change(orderId, request, {
    key: checkoutKey,
    revision: 0,
    action: 'confirm',
    note: 'verified',
  });
  expect(store.change).toHaveBeenCalledWith(
    orderId,
    checkoutKey,
    expect.objectContaining({ action: 'confirm' }),
  );
  expect(() => service.list({ filter: 'admin' }, { admin: true })).toThrow('INVALID_ORDER_QUERY');
  expect(() => service.change(orderId, checkoutKey, {})).toThrow('INVALID_ORDER_COMMAND');
  for (const method of ['list', 'detail', 'change'] as const)
    expect(Reflect.getMetadata('permission', ManagementController.prototype[method])).toBe(
      'orders:manage',
    );
});

test('customer endpoint only accepts cancellation and uses authenticated identity', async () => {
  const controller = new CustomerOrdersController(service);
  const input = { key: checkoutKey, revision: 0, action: 'cancel', note: 'Customer cancelled' };
  await controller.cancel(orderId, request, input);
  expect(store.change).toHaveBeenLastCalledWith(
    orderId,
    checkoutKey,
    expect.objectContaining({ action: 'cancel' }),
    true,
  );
  expect(() => service.cancelOwn(orderId, checkoutKey, {})).toThrow('INVALID_CANCEL_COMMAND');
  for (const extra of [{ restock: true }, { shipmentNumber: '123456' }])
    expect(() => service.cancelOwn(orderId, checkoutKey, { ...input, ...extra })).toThrow(
      'INVALID_CANCEL_COMMAND',
    );
  expect(() => service.cancelOwn(orderId, checkoutKey, { ...input, action: 'ship' })).toThrow(
    'INVALID_CANCEL_COMMAND',
  );
});
