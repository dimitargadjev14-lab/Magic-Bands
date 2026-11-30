import type { OrderCommand, OrderDetail, OrderList, OrderQuery } from '@magic/contracts';
export type Audience = { customerId: string } | { admin: true };
export abstract class ManagementStore {
  abstract list(input: OrderQuery, audience: Audience): Promise<OrderList>;
  abstract detail(id: string, audience: Audience): Promise<OrderDetail>;
  abstract change(
    id: string,
    actorId: string,
    command: OrderCommand,
    customerOnly?: boolean,
  ): Promise<OrderDetail>;
}
