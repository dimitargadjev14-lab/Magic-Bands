import { ConflictException } from '@nestjs/common';
import type { OrderCommand } from '@magic/contracts';
export function assertOrderReplay(
  existing: { orderId: string; actorId: string; command: unknown },
  id: string,
  actorId: string,
  command: OrderCommand,
) {
  if (
    existing.orderId !== id ||
    existing.actorId !== actorId ||
    Object.keys(existing.command as object).length !== Object.keys(command).length ||
    Object.entries(command).some(
      ([key, value]) => (existing.command as Record<string, unknown>)[key] !== value,
    )
  )
    throw new ConflictException('IDEMPOTENCY_CONFLICT');
}
