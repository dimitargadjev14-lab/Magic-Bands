import type { createAdminClient } from '../../../shared/api/admin-client';

export function createAdminRepository(client: ReturnType<typeof createAdminClient>) {
  return client;
}
