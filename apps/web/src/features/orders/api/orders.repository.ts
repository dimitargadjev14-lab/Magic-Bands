import { createOrdersClient } from '../../../shared/api/orders-client';
export function createOrdersRepository(admin: boolean) {
  return createOrdersClient(admin);
}
