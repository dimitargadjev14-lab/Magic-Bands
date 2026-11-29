import { randomUUID } from 'node:crypto';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { checkoutInputSchema, checkoutQuoteSchema } from '@magic/contracts';
import type { PlaceOrder } from '@magic/contracts';
import { Prisma } from '@prisma/client';
import { DatabaseService } from '../../../infrastructure/database.service';
import { tokenDigest } from '../../identity/application/session-token';
import { OrderStore } from '../application/order.store';
import type { MailJob, SavedQuote } from '../application/order.store';
import { orderReceipt } from './order.mapper';
import { release, reserve } from './reservation';
import { claimMail, finishMail } from './order-outbox';

@Injectable()
export class PrismaOrderStore extends OrderStore {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {
    super();
  }
  async saveQuote(value: SavedQuote) {
    await this.db.checkoutQuote.create({
      data: {
        id: value.quote.id,
        customerId: value.customerId,
        input: value.input,
        quote: value.quote,
        expiresAt: new Date(value.quote.expiresAt),
      },
    });
  }
  async place(input: PlaceOrder, customerId: string | null) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.placeOnce(input, customerId);
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          ['P2034', 'P2002'].includes(error.code) &&
          attempt < 2
        )
          continue;
        throw error;
      }
    }
  }
  private placeOnce(input: PlaceOrder, customerId: string | null) {
    return this.db.$transaction(
      async (tx) => {
        const accessHash = tokenDigest(input.key);
        const existing = await tx.shopOrder.findFirst({
          where: { OR: [{ accessHash }, { quoteId: input.quoteId }] },
        });
        if (existing) {
          if (
            existing.accessHash !== accessHash ||
            existing.quoteId !== input.quoteId ||
            existing.customerId !== customerId
          )
            throw new ConflictException('IDEMPOTENCY_CONFLICT');
          return orderReceipt(existing);
        }
        const saved = await tx.checkoutQuote.findUnique({ where: { id: input.quoteId } });
        if (!saved || saved.expiresAt <= new Date() || saved.customerId !== customerId)
          throw new ConflictException('QUOTE_EXPIRED');
        const request = checkoutInputSchema.parse(saved.input);
        const quote = checkoutQuoteSchema.parse(saved.quote);
        const reserved = await reserve(tx, request, quote);
        const id = randomUUID();
        const row = await tx.shopOrder.create({
          data: {
            id,
            quoteId: input.quoteId,
            accessHash,
            customerId,
            input: request,
            quote,
            reserved,
            expiresAt: new Date(Date.now() + 24 * 60 * 60000),
          },
        });
        await tx.orderOutbox.create({
          data: { id: `${id}:created`, orderId: id, event: 'created' },
        });
        return orderReceipt(row);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
  async receipt(key: string) {
    const row = await this.db.shopOrder.findUnique({ where: { accessHash: tokenDigest(key) } });
    if (!row) throw new NotFoundException();
    return orderReceipt(row);
  }
  async cancel(key: string) {
    const row = await this.db.shopOrder.findUnique({ where: { accessHash: tokenDigest(key) } });
    if (!row) throw new NotFoundException();
    await this.close(row.id, 'cancelled');
    return this.receipt(key);
  }
  private async close(id: string, status: 'cancelled' | 'expired') {
    await this.db.$transaction(async (tx) => {
      const changed = await tx.shopOrder.updateMany({
        where: {
          id,
          status: 'pending',
          ...(status === 'expired' ? { expiresAt: { lte: new Date() } } : {}),
        },
        data: { status },
      });
      if (!changed.count) return;
      const row = await tx.shopOrder.findUniqueOrThrow({ where: { id } });
      await release(tx, row.reserved);
      await tx.orderOutbox.create({ data: { id: `${id}:${status}`, orderId: id, event: status } });
    });
  }
  async expire() {
    const rows = await this.db.shopOrder.findMany({
      where: { status: 'pending', expiresAt: { lte: new Date() } },
      take: 100,
      orderBy: { expiresAt: 'asc' },
    });
    for (const row of rows) await this.close(row.id, 'expired');
    await this.db.checkoutQuote.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  }
  claimMail() {
    return claimMail(this.db);
  }
  finishMail(job: MailJob, success: boolean) {
    return finishMail(this.db, job, success);
  }
}
