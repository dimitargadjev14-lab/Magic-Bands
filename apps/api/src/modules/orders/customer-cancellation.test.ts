import { cancelPreparedOrder } from './infrastructure/customer-cancellation';
import { PrismaManagementStore } from './infrastructure/prisma-management.store';
import { orderShipping } from './infrastructure/order-shipping';
import { readOrder } from './infrastructure/order-reader';
import type { DatabaseService } from '../../infrastructure/database.service';
import { orderCommandSchema } from '@magic/contracts';
import { orderRow, orderId, checkoutKey } from '../../../../../test/fixtures/checkout';
import { orderReceipt } from '../checkout/infrastructure/order.mapper';
jest.mock('./infrastructure/order-shipping', () => ({ orderShipping: jest.fn() }));
jest.mock('./infrastructure/order-reader', () => ({ readOrder: jest.fn() }));
const command = orderCommandSchema.parse({
  key: checkoutKey,
  revision: 0,
  action: 'cancel',
  note: 'Customer request',
});
const cancel = jest.fn();
let row: Record<string, unknown> | null;
let audit: unknown;
const tx = {
  $queryRaw: jest.fn(),
  shopOrder: {
    findUnique: jest.fn(async () => row),
    update: jest.fn(async ({ data }) => {
      if (row) row = { ...row, ...data, revision: Number(row.revision) + 1 };
    }),
  },
  orderAudit: {
    findUnique: jest.fn(async () => audit),
    create: jest.fn(async ({ data }) => {
      audit = data;
    }),
    update: jest.fn(),
  },
  orderOutbox: { create: jest.fn() },
  productVariant: { updateMany: jest.fn() },
  product: { updateMany: jest.fn() },
};
const db = {
  ...tx,
  $transaction: async (fn: (tx: unknown) => unknown) => fn(tx),
} as unknown as DatabaseService;
beforeEach(() => {
  jest.clearAllMocks();
  row = {
    ...orderRow,
    customerId: checkoutKey,
    revision: 0,
    status: 'preparing',
    shipmentStatus: 'ready',
    shipmentNumber: '123456',
  };
  audit = null;
  cancel.mockReset().mockResolvedValue(undefined);
  jest.mocked(orderShipping).mockReturnValue({ cancel } as never);
  jest.mocked(readOrder).mockResolvedValue({
    receipt: orderReceipt(orderRow),
    input: orderRow.input,
    revision: 0,
    shipmentNumber: '123456',
    tracking: null,
    history: [],
  });
});
test('carrier confirmation precedes stock release; customer store returns only own detail', async () => {
  cancel.mockImplementation(async () => {
    expect(row).toMatchObject({ status: 'preparing', shipmentStatus: 'uncertain', revision: 1 });
    expect(tx.productVariant.updateMany).not.toHaveBeenCalled();
  });
  await new PrismaManagementStore(db).change(orderId, checkoutKey, command, true);
  expect(cancel).toHaveBeenCalledWith('123456');
  expect(row).toMatchObject({
    status: 'cancelled',
    shipmentStatus: 'unprepared',
    shipmentNumber: null,
    reserved: [],
  });
  expect(tx.productVariant.updateMany).toHaveBeenCalledTimes(1);
  expect(tx.orderAudit.update).toHaveBeenCalledWith({
    where: { id: checkoutKey },
    data: { action: 'cancel' },
  });
  expect(readOrder).toHaveBeenLastCalledWith(db, orderId, { customerId: checkoutKey });
});
test('missing/foreign orders and stale or shipped states never reach carrier', async () => {
  const original = row;
  for (const patch of [
    null,
    { customerId: 'other' },
    { revision: 1 },
    { status: 'shipped' },
    { shipmentStatus: 'uncertain' },
    { shipmentNumber: null },
  ]) {
    row = patch === null ? null : { ...original, ...patch };
    await expect(cancelPreparedOrder(db, orderId, checkoutKey, command)).rejects.toThrow();
  }
  expect(cancel).not.toHaveBeenCalled();
  row = { ...original, shipmentStatus: 'unprepared' };
  expect(await cancelPreparedOrder(db, orderId, checkoutKey, command)).toBe(false);
});
test('ambiguous cancellation never retries or releases stock, including command replays', async () => {
  cancel.mockRejectedValue(new Error('timeout'));
  await expect(cancelPreparedOrder(db, orderId, checkoutKey, command)).rejects.toThrow('timeout');
  expect(row).toMatchObject({ shipmentStatus: 'uncertain', revision: 1 });
  await expect(cancelPreparedOrder(db, orderId, checkoutKey, command)).rejects.toThrow(
    'CANCELLATION_REQUIRES_REVIEW',
  );
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(tx.productVariant.updateMany).not.toHaveBeenCalled();
  row = { ...row, status: 'cancelled' };
  expect(await cancelPreparedOrder(db, orderId, checkoutKey, command)).toBe(true);
  await expect(
    cancelPreparedOrder(db, orderId, checkoutKey, { ...command, note: 'changed' }),
  ).rejects.toThrow('IDEMPOTENCY_CONFLICT');
});
test.each(['missing', 'revision', 'shipment'])(
  'concurrent reconciliation %s cannot silently finalize cancellation',
  async (kind) => {
    cancel.mockImplementation(async () => {
      row =
        kind === 'missing'
          ? null
          : { ...row, ...(kind === 'revision' ? { revision: 99 } : { shipmentStatus: 'ready' }) };
    });
    await expect(cancelPreparedOrder(db, orderId, checkoutKey, command)).rejects.toThrow(
      'CANCELLATION_REQUIRES_REVIEW',
    );
    expect(tx.productVariant.updateMany).not.toHaveBeenCalled();
  },
);
