import { BadRequestException } from '@nestjs/common';
import { orderCommandSchema, orderQuerySchema } from '@magic/contracts';
import type { ManagementStore } from './management.store';
import type { Audience } from './management.store';
type Dependencies = { store: ManagementStore };
export function list(deps: Dependencies, input: unknown, audience: Audience) {
  const query = orderQuerySchema.safeParse(input);
  if (!query.success) throw new BadRequestException('INVALID_ORDER_QUERY');
  return deps.store.list(query.data, audience);
}
export function detail(deps: Dependencies, id: string, audience: Audience) {
  return deps.store.detail(id, audience);
}
export function change(deps: Dependencies, id: string, actorId: string, input: unknown) {
  const command = orderCommandSchema.safeParse(input);
  if (!command.success) throw new BadRequestException('INVALID_ORDER_COMMAND');
  return deps.store.change(id, actorId, command.data);
}

export function cancelOwn(deps: Dependencies, id: string, actorId: string, input: unknown) {
  const command = orderCommandSchema.safeParse(input);
  if (
    !command.success ||
    command.data.action !== 'cancel' ||
    command.data.restock ||
    command.data.shipmentNumber
  )
    throw new BadRequestException('INVALID_CANCEL_COMMAND');
  return deps.store.change(id, actorId, command.data, true);
}
