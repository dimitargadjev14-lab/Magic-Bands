import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { orderAccessSchema } from '@magic/contracts';
import type { OrderReceipt, Profile } from '@magic/contracts';

export abstract class ClaimOrderStore {
  abstract claim(key: string, profile: Profile): Promise<OrderReceipt>;
}
@Injectable()
export class ClaimOrder {
  constructor(@Inject(ClaimOrderStore) private readonly store: ClaimOrderStore) {}
  execute(input: unknown, profile: Profile) {
    const parsed = orderAccessSchema.safeParse(input);
    if (!parsed.success) throw new BadRequestException('INVALID_ORDER_ACCESS');
    return this.store.claim(parsed.data.key, profile);
  }
}
