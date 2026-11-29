import { ConflictException, NotFoundException } from '@nestjs/common';
import type { OrderCommand } from '@magic/contracts';
import type { DatabaseService } from '../../../infrastructure/database.service';
import { release } from '../../checkout/infrastructure/reservation';
import { transition, OrderTransitionError } from '../domain/transition';
export async function writeOrder(
  db: DatabaseService,
  id: string,
  actorId: string,
  command: OrderCommand,
) {
  return db.$transaction(async (tx) => {
    // Lock the row before checking idempotency and revision. Cancellation/expiry use the same row lock.
    await tx.$queryRaw`SELECT id FROM "ShopOrder" WHERE id = ${id}::uuid FOR UPDATE`;
    const existing = await tx.orderAudit.findUnique({ where: { id: command.key } });
    if (existing) {
      if (
        existing.orderId !== id ||
        existing.actorId !== actorId ||
        Object.keys(existing.command as object).length !== Object.keys(command).length ||
        Object.entries(command).some(
          ([key, value]) => (existing.command as Record<string, unknown>)[key] !== value,
        )
      )
        throw new ConflictException('IDEMPOTENCY_CONFLICT');
      return false;
    }
    const row = await tx.shopOrder.findUnique({ where: { id } });
    if (!row) throw new NotFoundException();
    const next = (() => {
      try {
        return transition(row, command, new Date());
      } catch (error) {
        if (error instanceof OrderTransitionError) throw new ConflictException(error.message);
        throw error;
      }
    })();
    const restock = command.action === 'cancel' || (command.action === 'return' && command.restock);
    await tx.shopOrder.update({
      where: { id },
      data: { ...next, revision: { increment: 1 }, ...(restock ? { reserved: [] } : {}) },
    });
    if (restock) await release(tx, row.reserved);
    await tx.orderAudit.create({
      data: {
        id: command.key,
        orderId: id,
        actorId,
        command,
        action: command.action,
        note: command.note,
      },
    });
    if (['confirm', 'prepare', 'ship', 'deliver', 'cancel', 'return'].includes(command.action))
      await tx.orderOutbox.create({
        data: { id: `${id}:${command.key}`, orderId: id, event: next.status },
      });
    return true;
  });
}
