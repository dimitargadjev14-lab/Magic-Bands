import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { checkoutInputSchema } from '@magic/contracts';
import type { Profile } from '@magic/contracts';
import { DatabaseService } from '../../../infrastructure/database.service';
import { tokenDigest } from '../../identity/public';
import { ClaimOrderStore } from '../application/claim-order';
import { orderReceipt } from './order.mapper';

@Injectable()
export class PrismaClaimOrderStore extends ClaimOrderStore {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {
    super();
  }
  claim(key: string, profile: Profile) {
    return this.db.$transaction(async (tx) => {
      const accessHash = tokenDigest(key);
      await tx.$queryRaw`SELECT id FROM "ShopOrder" WHERE "accessHash" = ${accessHash} FOR UPDATE`;
      const row = await tx.shopOrder.findUnique({ where: { accessHash } });
      if (!row || (row.customerId !== null && row.customerId !== profile.id))
        throw new NotFoundException();
      const input = checkoutInputSchema.parse(row.input);
      if (input.contact.email !== profile.email) throw new NotFoundException();
      if (row.customerId === null) {
        await tx.shopOrder.update({ where: { id: row.id }, data: { customerId: profile.id } });
        await tx.orderAudit.create({
          data: {
            id: randomUUID(),
            orderId: row.id,
            actorId: profile.id,
            action: 'claim',
            command: { action: 'claim' },
            note: 'Verified account and order capability',
          },
        });
      }
      return orderReceipt(row);
    });
  }
}
