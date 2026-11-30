import { PrismaManagementStore } from './infrastructure/prisma-management.store';
import { writeOrder } from './infrastructure/order-writer';
import type { DatabaseService } from '../../infrastructure/database.service';
import { orderRow, checkoutKey, orderId } from '../../../../../test/fixtures/checkout';
import { orderCommandSchema, orderQuerySchema } from '@magic/contracts';
import { EcontClient } from '../shipping/infrastructure/econt-client';
import * as rules from './domain/transition';
const tx = {
  $queryRaw: jest.fn(),
  shopOrder: {
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
  },
  orderAudit: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn() },
  orderOutbox: { create: jest.fn() },
  product: { updateMany: jest.fn() },
  productVariant: { updateMany: jest.fn() },
};
const db = { ...tx, $transaction: jest.fn(async (fn) => fn(tx)) } as unknown as DatabaseService;
const store = new PrismaManagementStore(db);
const command = (action = 'confirm', extra = {}) =>
  orderCommandSchema.parse({ key: checkoutKey, revision: 0, note: 'checked', action, ...extra });
beforeEach(() => {
  for (const value of Object.values(tx)) {
    if (typeof value === 'object') for (const mock of Object.values(value)) mock.mockReset();
  }
  tx.shopOrder.findFirst.mockResolvedValue(orderRow);
  tx.shopOrder.findUnique.mockResolvedValue(orderRow);
  tx.shopOrder.findMany.mockResolvedValue([orderRow]);
  tx.shopOrder.count.mockResolvedValue(1);
  tx.orderAudit.findMany.mockResolvedValue([
    {
      id: checkoutKey,
      action: 'confirm',
      note: 'checked',
      actorId: checkoutKey,
      createdAt: new Date(),
    },
  ]);
  process.env.ECONT_MODE = 'demo';
  process.env.APP_ENV = 'test';
});
afterEach(() => jest.restoreAllMocks());
test('reads only audience-owned orders, maps safe details and paginates every matching record', async () => {
  expect(await store.list(orderQuerySchema.parse({}), { admin: true })).toMatchObject({
    total: 1,
    page: 1,
    items: [{ id: orderId }],
  });
  await store.list(
    orderQuerySchema.parse({ search: 'buyer@example.test', filter: 'pending', page: 9 }),
    { customerId: checkoutKey },
  );
  expect(tx.shopOrder.count).toHaveBeenLastCalledWith({
    where: expect.objectContaining({ customerId: checkoutKey, status: 'pending' }),
  });
  await store.list(orderQuerySchema.parse({ search: orderId }), { admin: true });
  expect(tx.shopOrder.count).toHaveBeenLastCalledWith({
    where: expect.objectContaining({ OR: expect.arrayContaining([{ id: orderId }]) }),
  });
  await store.list(orderQuerySchema.parse({ search: 'MB-000001' }), { admin: true });
  expect(tx.shopOrder.count).toHaveBeenLastCalledWith({
    where: expect.objectContaining({ OR: expect.arrayContaining([{ number: 1 }]) }),
  });
  await store.list(orderQuerySchema.parse({ search: 'MB-9999999999' }), { admin: true });
  expect(tx.shopOrder.count).toHaveBeenLastCalledWith({
    where: expect.objectContaining({ OR: expect.not.arrayContaining([{ number: 9999999999 }]) }),
  });
  tx.shopOrder.count.mockResolvedValue(0);
  expect((await store.list(orderQuerySchema.parse({ page: 3 }), { admin: true })).page).toBe(1);
  const detail = await store.detail(orderId, { admin: true });
  expect(detail).not.toHaveProperty('accessHash');
  expect(detail.history).toHaveLength(1);
  expect((await store.detail(orderId, { customerId: checkoutKey })).history).toEqual([]);
  expect(tx.shopOrder.findFirst).toHaveBeenLastCalledWith({
    where: { id: orderId, customerId: checkoutKey },
  });
  tx.shopOrder.findFirst.mockResolvedValue({
    ...orderRow,
    tracking: { bg: 'Доставена', en: 'Delivered', checkedAt: new Date().toISOString() },
  });
  expect((await store.detail(orderId, { admin: true })).tracking?.en).toBe('Delivered');
  tx.shopOrder.findFirst.mockResolvedValue(null);
  await expect(store.detail(orderId, { admin: true })).rejects.toThrow();
});
test('serializes revisions, audit and outbox, rejects changed idempotency payloads, and releases stock exactly once', async () => {
  await store.change(orderId, checkoutKey, command());
  expect(tx.orderOutbox.create).toHaveBeenCalledWith({
    data: { id: `${orderId}:${checkoutKey}`, orderId, event: 'confirmed' },
  });
  expect(tx.orderAudit.create).toHaveBeenCalledTimes(1);
  tx.orderAudit.findUnique.mockResolvedValue({ orderId, actorId: checkoutKey, command: command() });
  await store.change(orderId, checkoutKey, command());
  expect(tx.orderAudit.create).toHaveBeenCalledTimes(1);
  for (const existing of [
    { orderId: 'other', actorId: checkoutKey, command: command() },
    { orderId, actorId: 'other', command: command() },
    { orderId, actorId: checkoutKey, command: command('cancel') },
    { orderId, actorId: checkoutKey, command: command('confirm', { shipmentNumber: '123456' }) },
  ]) {
    tx.orderAudit.findUnique.mockResolvedValue(existing);
    await expect(store.change(orderId, checkoutKey, command())).rejects.toThrow(
      'IDEMPOTENCY_CONFLICT',
    );
  }
  tx.orderAudit.findUnique.mockResolvedValue(null);
  await store.change(orderId, checkoutKey, command('cancel'));
  expect(tx.productVariant.updateMany).toHaveBeenCalledTimes(1);
  tx.shopOrder.findUnique.mockResolvedValue({ ...orderRow, status: 'delivered' });
  await store.change(orderId, checkoutKey, command('return', { restock: true }));
  expect(tx.productVariant.updateMany).toHaveBeenCalledTimes(2);
  await store.change(orderId, checkoutKey, command('return'));
  expect(tx.productVariant.updateMany).toHaveBeenCalledTimes(2);
  await store.change(orderId, checkoutKey, command('paid'));
  tx.shopOrder.findUnique.mockResolvedValue(null);
  await expect(store.change(orderId, checkoutKey, command())).rejects.toThrow();
  tx.shopOrder.findUnique.mockResolvedValue({ ...orderRow, revision: 1 });
  await expect(store.change(orderId, checkoutKey, command())).rejects.toThrow(
    'ORDER_TRANSITION_CONFLICT',
  );
  jest.spyOn(rules, 'transition').mockImplementation(() => {
    throw new Error('unexpected');
  });
  await expect(writeOrder(db, orderId, checkoutKey, command())).rejects.toThrow('unexpected');
});
test('persists uncertain before external creation and does not repeat ambiguous shipments', async () => {
  tx.shopOrder.findUnique.mockResolvedValue({ ...orderRow, status: 'confirmed' });
  const create = jest.spyOn(EcontClient.prototype, 'create').mockImplementation(async () => {
    expect(tx.shopOrder.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ shipmentStatus: 'uncertain' }) }),
    );
    return { label: { shipmentNumber: '123456' } };
  });
  await store.change(orderId, checkoutKey, command('label'));
  expect(tx.shopOrder.update).toHaveBeenLastCalledWith({
    where: { id: orderId },
    data: { shipmentNumber: '123456', shipmentStatus: 'ready', revision: { increment: 1 } },
  });
  create.mockRejectedValue(new Error('timeout'));
  await expect(store.change(orderId, checkoutKey, command('label'))).rejects.toThrow('timeout');
  tx.orderAudit.findUnique.mockResolvedValue({
    orderId,
    actorId: checkoutKey,
    command: command('label'),
  });
  await store.change(orderId, checkoutKey, command('label'));
  expect(create).toHaveBeenCalledTimes(2);
});
test('reconciliation and tracking validate provider status before persisting it', async () => {
  const read = jest.spyOn(EcontClient.prototype, 'read').mockResolvedValue({
    shipmentStatuses: [
      {
        status: {
          shipmentNumber: '123456',
          shortDeliveryStatus: 'Път',
          shortDeliveryStatusEn: 'Transit',
        },
      },
    ],
  });
  tx.shopOrder.findUnique.mockResolvedValue({
    ...orderRow,
    status: 'confirmed',
    shipmentStatus: 'uncertain',
  });
  await store.change(orderId, checkoutKey, command('reconcile', { shipmentNumber: '123456' }));
  expect(tx.shopOrder.update).toHaveBeenLastCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ tracking: expect.objectContaining({ en: 'Transit' }) }),
    }),
  );
  tx.shopOrder.findUnique.mockResolvedValue({
    ...orderRow,
    status: 'shipped',
    shipmentStatus: 'ready',
  });
  tx.shopOrder.findFirst.mockResolvedValue({ ...orderRow, shipmentNumber: '123456' });
  await store.change(orderId, checkoutKey, command('track'));
  read.mockResolvedValue({ shipmentStatuses: [{}, { status: { shipmentNumber: '999999' } }] });
  await expect(store.change(orderId, checkoutKey, command('track'))).rejects.toThrow(
    'SHIPMENT_STATUS_UNAVAILABLE',
  );
});

test('customer cancellation checks ownership under lock, prevents other commands and hides admin history', async () => {
  tx.shopOrder.findUnique.mockResolvedValue(null);
  await expect(store.change(orderId, checkoutKey, command('cancel'), true)).rejects.toThrow();
  tx.shopOrder.findUnique.mockResolvedValue({ ...orderRow, customerId: 'other' });
  await expect(store.change(orderId, checkoutKey, command('cancel'), true)).rejects.toThrow();
  tx.shopOrder.findUnique.mockResolvedValue({ ...orderRow, customerId: checkoutKey });
  await expect(store.change(orderId, checkoutKey, command('confirm'), true)).rejects.toThrow(
    'CUSTOMER_CANCEL_ONLY',
  );
  const result = await store.change(orderId, checkoutKey, command('cancel'), true);
  expect(result.history).toEqual([]);
  expect(tx.shopOrder.findFirst).toHaveBeenLastCalledWith({
    where: { id: orderId, customerId: checkoutKey },
  });
  expect(tx.productVariant.updateMany).toHaveBeenCalledTimes(1);
});
test.each(['1', '000001', 'mb-000001', 'MB- 000001'])(
  'order search accepts customer-facing number %s',
  async (search) => {
    const result = await store.list(orderQuerySchema.parse({ search }), {
      customerId: checkoutKey,
    });
    expect(tx.shopOrder.count).toHaveBeenLastCalledWith({
      where: expect.objectContaining({
        customerId: checkoutKey,
        OR: expect.arrayContaining([{ number: 1 }]),
      }),
    });
    expect(result.items[0]?.contact.email).toBe(orderRow.input.contact.email);
  },
);

test('customer writes recheck missing or foreign ownership inside the final transaction', async () => {
  for (const row of [null, { ...orderRow, customerId: 'other' }]) {
    tx.shopOrder.findUnique.mockResolvedValue(row);
    await expect(writeOrder(db, orderId, checkoutKey, command('cancel'), true)).rejects.toThrow();
  }
  expect(tx.shopOrder.update).not.toHaveBeenCalled();
});
