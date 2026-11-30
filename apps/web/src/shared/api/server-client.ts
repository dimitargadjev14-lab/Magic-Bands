import { createApiClient } from '@magic/api-client';
import { serverOrigin } from './server-origin';

export function createServerClient() {
  return createApiClient(serverOrigin(), (input, init) => globalThis.fetch(input, init));
}
