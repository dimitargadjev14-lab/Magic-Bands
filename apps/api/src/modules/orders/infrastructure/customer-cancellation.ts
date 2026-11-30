import { ConflictException, NotFoundException } from '@nestjs/common';
import type { OrderCommand } from '@magic/contracts';
import type { DatabaseService } from '../../../infrastructure/database.service';
import { release } from '../../checkout/public-infrastructure';
import { assertOrderReplay } from './order-idempotency';
import { readOrder } from './order-reader';
import { orderShipping } from './order-shipping';

/** Commit the uncertain state before contacting the carrier. An ambiguous response is never retried. */
export async function cancelPreparedOrder(
  db: DatabaseService,
  id: string,
  actorId: string,
  command: OrderCommand,
) {
  const attempt = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "ShopOrder" WHERE id = ${id}::uuid FOR UPDATE`;
    const row = await tx.shopOrder.findUnique({ where: { id } });
    if (!row || row.customerId !== actorId) throw new NotFoundException();
    if (row.shipmentStatus === 'unprepared') return null;
    const previous = await tx.orderAudit.findUnique({ where: { id: command.key } });
    if (previous) {
      assertOrderReplay(previous, id, actorId, command);
      if (row.status === 'cancelled') return { completed: true as const };
      throw new ConflictException('CANCELLATION_REQUIRES_REVIEW');
    }
    if (
      row.revision !== command.revision ||
      !['confirmed', 'preparing'].includes(row.status) ||
      row.shipmentStatus !== 'ready' ||
      !row.shipmentNumber
    )
      throw new ConflictException('ORDER_TRANSITION_CONFLICT');
    await tx.shopOrder.update({
      where: { id },
      data: { shipmentStatus: 'uncertain', revision: { increment: 1 } },
    });
    await tx.orderAudit.create({
      data: {
        id: command.key,
        orderId: id,
        actorId,
        command,
        action: 'cancel_label',
        note: command.note,
      },
    });
    return {
      completed: false as const,
      revision: row.revision + 1,
      shipmentNumber: row.shipmentNumber,
    };
  });
  if (!attempt) return false;
  if (attempt.completed) return true;
  const order = await readOrder(db, id, { customerId: actorId });
  await orderShipping(order).cancel(attempt.shipmentNumber);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "ShopOrder" WHERE id = ${id}::uuid FOR UPDATE`;
    const row = await tx.shopOrder.findUnique({ where: { id } });
    if (!row || row.revision !== attempt.revision || row.shipmentStatus !== 'uncertain')
      throw new ConflictException('CANCELLATION_REQUIRES_REVIEW');
    await tx.shopOrder.update({
      where: { id },
      data: {
        status: 'cancelled',
        shipmentStatus: 'unprepared',
        shipmentNumber: null,
        reserved: [],
        revision: { increment: 1 },
      },
    });
    await release(tx, row.reserved);
    await tx.orderAudit.update({ where: { id: command.key }, data: { action: 'cancel' } });
    await tx.orderOutbox.create({
      data: { id: `${id}:${command.key}`, orderId: id, event: 'cancelled' },
    });
  });
  return true;
}
