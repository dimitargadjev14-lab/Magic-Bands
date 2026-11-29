import type { createIdentityClient } from '../../../shared/api/identity-client';

export function createAuthRepository(api: ReturnType<typeof createIdentityClient>) {
  return api;
}
export type AuthRepository = ReturnType<typeof createAuthRepository>;
