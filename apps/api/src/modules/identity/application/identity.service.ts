import type { Role, Locale } from '@magic/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { IdentityStore } from './identity.store';

@Injectable()
export class IdentityService {
  constructor(@Inject(IdentityStore) private readonly store: IdentityStore) {}
  updateLocale(id: string, locale: Locale) {
    return this.store.updateLocale(id, locale);
  }
  changeRole(actor: string, target: string, role: Role) {
    return this.store.changeRole(actor, target, role);
  }
}
