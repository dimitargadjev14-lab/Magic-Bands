import { NotFoundException } from '@nestjs/common';
import { checkoutInputSchema, trackingSchema, orderReceiptSchema } from '@magic/contracts';
import type { OrderQuery } from '@magic/contracts';
import { Prisma } from '@prisma/client';
import type { DatabaseService } from '../../../infrastructure/database.service';
import { orderReceipt } from '../../checkout/public-infrastructure';
import type { Audience } from '../application/management.store';
export async function listOrders(db: DatabaseService, input: OrderQuery, audience: Audience) {
  const number = input.search
    .trim()
    .toUpperCase()
    .replace(/^MB-?\s*/, '');
  const where: Prisma.ShopOrderWhereInput = {
    ...('customerId' in audience ? { customerId: audience.customerId } : {}),
    ...(input.filter === 'all' ? {} : { status: input.filter }),
    ...(input.search
      ? {
          OR: [
            ...(/^[0-9]{1,10}$/.test(number) && Number(number) <= 2147483647
              ? [{ number: Number(number) }]
              : []),
            ...(orderReceiptSchema.shape.id.safeParse(input.search).success
              ? [{ id: input.search }]
              : []),
            { input: { path: ['contact', 'email'], string_contains: input.search } },
            { input: { path: ['contact', 'name'], string_contains: input.search } },
          ],
        }
      : {}),
  };
  return db.$transaction(
    async (tx) => {
      const total = await tx.shopOrder.count({ where });
      const page = Math.min(input.page, Math.max(1, Math.ceil(total / input.size)));
      const rows = await tx.shopOrder.findMany({
        where,
        take: input.size,
        skip: (page - 1) * input.size,
        orderBy: [{ createdAt: input.direction }, { id: input.direction }],
      });
      return {
        items: rows.map((row) => ({
          ...orderReceipt(row),
          contact: checkoutInputSchema.parse(row.input).contact,
        })),
        total,
        page,
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}
export async function readOrder(db: DatabaseService, id: string, audience: Audience) {
  return db.$transaction(
    async (tx) => {
      const row = await tx.shopOrder.findFirst({
        where: { id, ...('customerId' in audience ? { customerId: audience.customerId } : {}) },
      });
      if (!row) throw new NotFoundException();
      const history =
        'admin' in audience
          ? await tx.orderAudit.findMany({
              where: { orderId: id },
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            })
          : [];
      return {
        receipt: orderReceipt(row),
        input: checkoutInputSchema.parse(row.input),
        revision: row.revision,
        shipmentNumber: row.shipmentNumber,
        tracking: row.tracking === null ? null : trackingSchema.parse(row.tracking),
        history: history.map((entry) => ({
          id: entry.id,
          action: entry.action,
          note: entry.note,
          actorId: entry.actorId,
          createdAt: entry.createdAt.toISOString(),
        })),
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}
