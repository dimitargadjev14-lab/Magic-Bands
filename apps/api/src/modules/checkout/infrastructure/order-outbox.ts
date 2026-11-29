import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { checkoutInputSchema } from '@magic/contracts';
import type { DatabaseService } from '../../../infrastructure/database.service';
import type { MailJob } from '../application/order.store';
import { orderReceipt } from './order.mapper';

export async function claimMail(db: DatabaseService): Promise<MailJob | null> {
  const now = new Date();
  const row = await db.orderOutbox.findFirst({
    where: { sentAt: null, availableAt: { lte: now } },
    orderBy: { availableAt: 'asc' },
  });
  if (!row) return null;
  const lease = randomUUID();
  const changed = await db.orderOutbox.updateMany({
    where: { id: row.id, sentAt: null, availableAt: { lte: now } },
    data: { lease, attempts: { increment: 1 }, availableAt: new Date(now.getTime() + 5 * 60000) },
  });
  if (!changed.count) return null;
  const order = await db.shopOrder.findUniqueOrThrow({ where: { id: row.orderId } });
  return {
    id: row.id,
    lease,
    attempts: row.attempts + 1,
    event: z
      .enum([
        'created',
        'pending',
        'confirmed',
        'preparing',
        'shipped',
        'delivered',
        'returned',
        'cancelled',
        'expired',
      ])
      .parse(row.event),
    input: checkoutInputSchema.parse(order.input),
    receipt: orderReceipt(order),
  };
}
export async function finishMail(db: DatabaseService, job: MailJob, success: boolean) {
  await db.orderOutbox.updateMany({
    where: { id: job.id, lease: job.lease },
    data: {
      lease: null,
      ...(success
        ? { sentAt: new Date() }
        : {
            availableAt: new Date(
              Date.now() + Math.min(3600000, 1000 * 2 ** Math.min(job.attempts, 12)),
            ),
          }),
    },
  });
}
