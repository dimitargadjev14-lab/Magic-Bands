import { emailSchema } from '@magic/contracts';
import type { IdentityStore } from '../application/identity.store';

export async function bootstrapSuperadmin(store: IdentityStore, email: string) {
  return store.bootstrapSuperadmin(emailSchema.parse(email));
}
