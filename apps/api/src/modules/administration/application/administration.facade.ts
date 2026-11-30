import { Inject, Injectable } from '@nestjs/common';
import type { StoreSettings } from '@magic/contracts';
import { AdministrationStore } from './administration.store';
import * as operations from './administration.use-cases';
@Injectable()
export class AdministrationFacade {
  private readonly dependencies: { store: AdministrationStore };
  constructor(@Inject(AdministrationStore) store: AdministrationStore) {
    this.dependencies = { store };
  }
  overview() {
    return operations.overview(this.dependencies);
  }
  accounts(search: string, page: number) {
    return operations.accounts(this.dependencies, search, page);
  }
  audit() {
    return operations.audit(this.dependencies);
  }
  settings() {
    return operations.settings(this.dependencies);
  }
  updateSettings(settings: StoreSettings) {
    return operations.updateSettings(this.dependencies, settings);
  }
}
