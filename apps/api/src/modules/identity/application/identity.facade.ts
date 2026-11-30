import type { Role, Locale } from '@magic/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { IdentityStore } from './identity.store';
import * as operations from './identity.use-cases';
@Injectable()
export class IdentityFacade {
  private readonly dependencies: { store: IdentityStore };
  constructor(@Inject(IdentityStore) store: IdentityStore) {
    this.dependencies = { store };
  }
  updateLocale(id: string, locale: Locale) {
    return operations.updateLocale(this.dependencies, id, locale);
  }
  changeRole(actor: string, target: string, role: Role) {
    return operations.changeRole(this.dependencies, actor, target, role);
  }
}
