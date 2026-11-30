import { createApiClient } from '@magic/api-client';

export function createBrowserClient() {
  return createApiClient(process.env.NEXT_PUBLIC_API_URL ?? '/api', (input, init) =>
    globalThis.fetch(input, init),
  );
}
