import { createApiClient } from '@magic/api-client';
import { serverOrigin } from './server-origin';
import { cookies } from 'next/headers';

export function createServerClient() {
  return createApiClient(serverOrigin(), serverFetch);
}
export async function serverFetch(input: string | URL | Request, init?: RequestInit) {
  if (process.env.STAGING_ACCESS_MODE !== 'accounts') return globalThis.fetch(input, init);
  const token = (await cookies()).get('magic_session')?.value;
  const headers = new Headers(init?.headers);
  if (token) headers.set('cookie', `magic_session=${token}`);
  return globalThis.fetch(input, { ...init, headers, cache: 'no-store' });
}
