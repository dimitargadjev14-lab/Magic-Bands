import 'reflect-metadata';
import { Prisma } from '@prisma/client';
import { DatabaseService } from '../../infrastructure/database.service';
import {
  checkoutInput,
  checkoutQuote,
  checkoutKey,
  checkoutId,
  orderRow,
} from '../../../../../test/fixtures/checkout';
import { productRecord, productId } from '../../../../../test/fixtures/product';
import { PrismaOrderStore } from './infrastructure/prisma-order.store';
import { orderReceipt } from './infrastructure/order.mapper';
import { reserve, release } from './infrastructure/reservation';
const tx = {
  checkoutQuote: { create: jest.fn(), findUnique: jest.fn(), deleteMany: jest.fn() },
  shopOrder: {
    findFirst: jest.fn(),
    create: jest.fn(),
    findUnique: jest.fn(),
    updateMany: jest.fn(),
    findUniqueOrThrow: jest.fn(),
    findMany: jest.fn(),
  },
  product: { updateMany: jest.fn(), findMany: jest.fn() },
  productVariant: { updateMany: jest.fn() },
  orderOutbox: { create: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn() },
};
const transaction = tx as unknown as Prisma.TransactionClient;
let db: DatabaseService;
let store: PrismaOrderStore;
beforeEach(() => {
  for (const model of Object.values(tx)) for (const fn of Object.values(model)) fn.mockReset();
  tx.checkoutQuote.findUnique.mockResolvedValue({
    id: checkoutId,
    customerId: null,
    input: checkoutInput,
    quote: checkoutQuote,
    expiresAt: new Date(Date.now() + 600000),
  });
  tx.shopOrder.create.mockResolvedValue(orderRow);
  tx.shopOrder.findUnique.mockResolvedValue(orderRow);
  tx.shopOrder.findUniqueOrThrow.mockResolvedValue(orderRow);
  tx.shopOrder.updateMany.mockResolvedValue({ count: 1 });
  tx.product.findMany.mockResolvedValue([productRecord]);
  tx.productVariant.updateMany.mockResolvedValue({ count: 1 });
  db = new DatabaseService();
  jest
    .spyOn(db, '$transaction')
    .mockImplementation((async (work: (value: unknown) => unknown) => work(tx)) as never);
  for (const [name, model] of Object.entries(tx))
    for (const [method, fn] of Object.entries(model))
      jest
        .spyOn(db[name as keyof DatabaseService] as never, method as never)
        .mockImplementation(fn as never);
  store = new PrismaOrderStore(db);
});
afterEach(() => jest.restoreAllMocks());
test('place atomically reserves stock and records one order/outbox; replay and mismatched keys are handled', async () => {
  await store.saveQuote({ input: checkoutInput, quote: checkoutQuote, customerId: null });
  expect(tx.checkoutQuote.create).toHaveBeenCalled();
  const input = { key: checkoutKey, quoteId: checkoutId };
  expect(await store.place(input, null)).toEqual(orderReceipt(orderRow));
  expect(tx.productVariant.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({ data: { stock: { decrement: 1 } } }),
  );
  expect(tx.orderOutbox.create).toHaveBeenCalledTimes(1);
  tx.shopOrder.findFirst.mockResolvedValue(orderRow);
  await store.place(input, null);
  expect(tx.shopOrder.create).toHaveBeenCalledTimes(1);
  for (const row of [
    { ...orderRow, accessHash: 'other' },
    { ...orderRow, quoteId: checkoutKey },
    { ...orderRow, customerId: checkoutKey },
  ]) {
    tx.shopOrder.findFirst.mockResolvedValueOnce(row);
    await expect(store.place(input, null)).rejects.toThrow('IDEMPOTENCY_CONFLICT');
  }
  tx.shopOrder.findFirst.mockResolvedValue(null);
  for (const saved of [
    null,
    { customerId: null, expiresAt: new Date(0) },
    { customerId: checkoutKey, expiresAt: new Date(Date.now() + 10000) },
  ]) {
    tx.checkoutQuote.findUnique.mockResolvedValueOnce(saved);
    await expect(store.place(input, null)).rejects.toThrow('QUOTE_EXPIRED');
  }
  const conflict = new Prisma.PrismaClientKnownRequestError('retry', {
    code: 'P2034',
    clientVersion: 'test',
  });
  jest.spyOn(db, '$transaction').mockRejectedValueOnce(conflict);
  await expect(store.place(input, null)).resolves.toMatchObject({ id: orderRow.id });
  jest.spyOn(db, '$transaction').mockRejectedValue(conflict);
  await expect(store.place(input, null)).rejects.toThrow('retry');
});
test('receipt uses a hashed capability; cancellation and expiry release only a successfully transitioned pending order', async () => {
  expect(await store.receipt(checkoutKey)).toEqual(orderReceipt(orderRow));
  expect(tx.shopOrder.findUnique).toHaveBeenCalledWith({
    where: { accessHash: orderRow.accessHash },
  });
  tx.shopOrder.findUnique.mockResolvedValueOnce(null);
  await expect(store.receipt(checkoutKey)).rejects.toThrow();
  tx.shopOrder.findUnique.mockResolvedValueOnce(null);
  await expect(store.cancel(checkoutKey)).rejects.toThrow();
  await store.cancel(checkoutKey);
  expect(tx.productVariant.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({ data: { stock: { increment: 1 } } }),
  );
  tx.shopOrder.updateMany.mockResolvedValueOnce({ count: 0 });
  await store.cancel(checkoutKey);
  expect(tx.orderOutbox.create).toHaveBeenCalledTimes(1);
  tx.shopOrder.findMany.mockResolvedValue([orderRow]);
  await store.expire();
  expect(tx.checkoutQuote.deleteMany).toHaveBeenCalled();
});
test('reservation rejects price/stock changes, skips made-to-order and unused variants, and rolls back insufficient aggregate stock', async () => {
  const variants = productRecord.variants;
  tx.product.findMany.mockResolvedValueOnce([]);
  await expect(reserve(transaction, checkoutInput, checkoutQuote)).rejects.toThrow('CART_CHANGED');
  await expect(
    reserve(transaction, checkoutInput, { ...checkoutQuote, subtotalCents: 151 }),
  ).rejects.toThrow('CART_CHANGED');
  await expect(
    reserve(transaction, checkoutInput, { ...checkoutQuote, lines: [] }),
  ).rejects.toThrow('CART_CHANGED');
  tx.productVariant.updateMany.mockResolvedValueOnce({ count: 0 });
  await expect(reserve(transaction, checkoutInput, checkoutQuote)).rejects.toThrow('CART_CHANGED');
  tx.product.findMany.mockResolvedValueOnce([
    {
      ...productRecord,
      variants: [
        { ...variants[0], fulfillment: 'made_to_order', stock: null },
        { ...variants[0], sku: 'UNUSED' },
      ],
    },
  ]);
  expect(await reserve(transaction, checkoutInput, checkoutQuote)).toEqual([]);
  await release(transaction, [
    { sku: 'OTHER', productId, quantity: 1 },
    { sku: 'TEST-20', productId, quantity: 1 },
  ]);
});
test('outbox claim is exclusive, leased, recoverable and acknowledged only by its lease owner', async () => {
  tx.orderOutbox.findFirst.mockResolvedValueOnce(null);
  expect(await store.claimMail()).toBeNull();
  tx.orderOutbox.findFirst.mockResolvedValue({
    id: 'event',
    orderId: orderRow.id,
    event: 'created',
    attempts: 0,
  });
  tx.orderOutbox.updateMany.mockResolvedValueOnce({ count: 0 });
  expect(await store.claimMail()).toBeNull();
  tx.orderOutbox.updateMany.mockResolvedValue({ count: 1 });
  const job = await store.claimMail();
  expect(job).toMatchObject({ id: 'event', attempts: 1, receipt: { id: orderRow.id } });
  if (!job) throw new Error('expected job');
  await store.finishMail(job, true);
  expect(tx.orderOutbox.updateMany).toHaveBeenLastCalledWith(
    expect.objectContaining({
      where: { id: 'event', lease: job.lease },
      data: { lease: null, sentAt: expect.any(Date) },
    }),
  );
  await store.finishMail({ ...job, attempts: 50 }, false);
  expect(tx.orderOutbox.updateMany).toHaveBeenLastCalledWith(
    expect.objectContaining({ data: { lease: null, availableAt: expect.any(Date) } }),
  );
});
