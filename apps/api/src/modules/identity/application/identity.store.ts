import type { Profile, Role, Locale } from '@magic/contracts';

export abstract class IdentityStore {
  abstract updateLocale(id: string, locale: Locale): Promise<Profile>;
  abstract changeRole(actorId: string, targetId: string, role: Role): Promise<Profile>;
  abstract bootstrapSuperadmin(email: string): Promise<Profile>;
}
