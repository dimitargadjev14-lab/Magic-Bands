import { gridSchemas } from '@magic/contracts';
import type { GridKind, GridQuery, GridResult } from '@magic/contracts';
import { AdminRequestError } from './admin-client';
export function createGridClient<K extends GridKind>(kind: K) {
  return async (query: GridQuery, signal?: AbortSignal): Promise<GridResult<K>> => {
    const params = new URLSearchParams(
      Object.entries(query).map(([key, value]) => [key, String(value)]),
    );
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4100'}/admin/grid/${kind}?${params}`,
      { credentials: 'include', cache: 'no-store', signal },
    );
    if (!response.ok) throw new AdminRequestError(response.status);
    return gridSchemas[kind].parse(await response.json()) as GridResult<K>;
  };
}
