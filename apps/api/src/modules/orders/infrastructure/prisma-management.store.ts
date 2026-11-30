import { cancelPreparedOrder } from './customer-cancellation';
import { Inject, Injectable } from '@nestjs/common';
import { orderCommandSchema } from '@magic/contracts';
import type { OrderCommand, OrderQuery } from '@magic/contracts';
import { DatabaseService } from '../../../infrastructure/database.service';
import { ManagementStore } from '../application/management.store';
import type { Audience } from '../application/management.store';
import { listOrders, readOrder } from './order-reader';
import { writeOrder } from './order-writer';
import { orderShipping } from './order-shipping';
@Injectable()
export class PrismaManagementStore extends ManagementStore {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {
    super();
  }
  list(input: OrderQuery, audience: Audience) {
    return listOrders(this.db, input, audience);
  }
  detail(id: string, audience: Audience) {
    return readOrder(this.db, id, audience);
  }
  async change(id: string, actorId: string, command: OrderCommand, customerOnly = false) {
    if (
      customerOnly &&
      command.action === 'cancel' &&
      (await cancelPreparedOrder(this.db, id, actorId, command))
    )
      return this.detail(id, { customerId: actorId });
    const applied = await writeOrder(this.db, id, actorId, command, customerOnly);
    const audience = customerOnly ? { customerId: actorId } : { admin: true as const };
    const order = await this.detail(id, audience);
    if (!applied) return order;
    // A create attempt is committed as uncertain BEFORE any provider call. Never retry it blindly.
    if (command.action === 'label') {
      const shipmentNumber = await orderShipping(order).create();
      await this.db.shopOrder.update({
        where: { id },
        data: {
          shipmentNumber,
          shipmentStatus: 'ready',
          revision: { increment: 1 },
        },
      });
    }
    if (command.action === 'reconcile' || command.action === 'track') {
      const shipmentNumber = orderCommandSchema.shape.shipmentNumber
        .unwrap()
        .parse(command.shipmentNumber ?? order.shipmentNumber);
      const tracking = await orderShipping(order).track(shipmentNumber);
      await this.db.shopOrder.update({
        where: { id },
        data: {
          shipmentNumber,
          shipmentStatus: 'ready',
          tracking,
          revision: { increment: 1 },
        },
      });
    }
    return this.detail(id, audience);
  }
}
