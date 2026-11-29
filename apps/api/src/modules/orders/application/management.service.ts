import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { orderCommandSchema, orderQuerySchema } from '@magic/contracts';
import { ManagementStore } from './management.store';
import type { Audience } from './management.store';
@Injectable()
export class ManagementService {
  constructor(@Inject(ManagementStore) private readonly store: ManagementStore) {}
  list(input: unknown, audience: Audience) {
    const query = orderQuerySchema.safeParse(input);
    if (!query.success) throw new BadRequestException('INVALID_ORDER_QUERY');
    return this.store.list(query.data, audience);
  }
  detail(id: string, audience: Audience) {
    return this.store.detail(id, audience);
  }
  change(id: string, actorId: string, input: unknown) {
    const command = orderCommandSchema.safeParse(input);
    if (!command.success) throw new BadRequestException('INVALID_ORDER_COMMAND');
    return this.store.change(id, actorId, command.data);
  }
}
