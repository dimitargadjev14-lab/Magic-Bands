import 'reflect-metadata';
import type { Profile } from '@magic/contracts';
import type { DatabaseService } from '../../infrastructure/database.service';
import { ClaimOrder } from './application/claim-order';
import { ClaimOrderController } from './api/claim-order.controller';
import { PrismaClaimOrderStore } from './infrastructure/prisma-claim-order.store';
import { orderRow, checkoutKey } from '../../../../../test/fixtures/checkout';
import { orderReceipt } from './infrastructure/order.mapper';
const profile: Profile = {
  id: checkoutKey,
  email: 'checkout@example.test',
  locale: 'bg',
  role: 'customer',
};
test('claim validates capabilities, email and ownership, records one audit and is idempotent', async () => {
  const tx = {
    $queryRaw: jest.fn(),
    shopOrder: { findUnique: jest.fn().mockResolvedValue(orderRow), update: jest.fn() },
    orderAudit: { create: jest.fn() },
  };
  const db = { $transaction: jest.fn((work) => work(tx)) } as unknown as DatabaseService;
  const store = new PrismaClaimOrderStore(db);
  const controller = new ClaimOrderController(new ClaimOrder(store));
  const req = { headers: {}, profile };
  expect(() => controller.execute({ key: 'bad' }, req)).toThrow('INVALID_ORDER_ACCESS');
  expect(await controller.execute({ key: checkoutKey }, req)).toEqual(orderReceipt(orderRow));
  expect(tx.shopOrder.update).toHaveBeenCalledWith({
    where: { id: orderRow.id },
    data: { customerId: profile.id },
  });
  expect(tx.orderAudit.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ actorId: profile.id, action: 'claim', orderId: orderRow.id }),
  });
  expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  tx.shopOrder.findUnique.mockResolvedValue({ ...orderRow, customerId: profile.id });
  await controller.execute({ key: checkoutKey }, req);
  expect(tx.orderAudit.create).toHaveBeenCalledTimes(1);
  for (const row of [
    null,
    { ...orderRow, customerId: 'other' },
    {
      ...orderRow,
      input: {
        ...orderRow.input,
        contact: { ...orderRow.input.contact, email: 'other@example.test' },
      },
    },
  ]) {
    tx.shopOrder.findUnique.mockResolvedValue(row);
    await expect(store.claim(checkoutKey, profile)).rejects.toThrow('Not Found');
  }
  expect(tx.shopOrder.update).toHaveBeenCalledTimes(1);
});
