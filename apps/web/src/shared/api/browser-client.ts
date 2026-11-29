import { createApiClient } from '@magic/api-client';

export function createBrowserClient() {
  return createApiClient(
    process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4100',
    (input, init) => globalThis.fetch(input, init),
  );
}
