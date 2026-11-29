import {
  accountListSchema,
  adminOverviewSchema,
  profileSchema,
  roleAuditSchema,
} from '@magic/contracts';
import type { Role } from '@magic/contracts';

export class AdminRequestError extends Error {
  constructor(public readonly status: number) {
    super('ADMIN_REQUEST_FAILED');
  }
}
export function createAdminClient() {
  async function request(path: string, signal?: AbortSignal, body?: unknown) {
    const response = await globalThis.fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4100'}${path}`,
      {
        method: body === undefined ? 'GET' : 'PATCH',
        credentials: 'include',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
    );
    if (!response.ok) throw new AdminRequestError(response.status);
    return response.json();
  }
  return {
    overview: async (signal?: AbortSignal) =>
      adminOverviewSchema.parse(await request('/admin/overview', signal)),
    accounts: async (search: string, page: number, signal?: AbortSignal) =>
      accountListSchema.parse(
        await request(
          `/admin/accounts?${new URLSearchParams({ search, page: String(page) })}`,
          signal,
        ),
      ),
    audit: async (signal?: AbortSignal) =>
      roleAuditSchema.parse(await request('/admin/audit', signal)),
    changeRole: async (id: string, role: Role) =>
      profileSchema.parse(
        await request(`/identity/roles/${encodeURIComponent(id)}`, undefined, { role }),
      ),
  };
}
