import { Inject, Injectable } from '@nestjs/common';
import type { StoreSettings } from '@magic/contracts';
import { AdministrationStore } from './administration.store';

@Injectable()
export class AdministrationService {
  constructor(@Inject(AdministrationStore) private readonly store: AdministrationStore) {}
  overview() {
    return this.store.overview();
  }
  accounts(search: string, page: number) {
    return this.store.accounts(search, page);
  }
  audit() {
    return this.store.audit();
  }
  settings() {
    return this.store.settings();
  }
  updateSettings(settings: StoreSettings) {
    return this.store.updateSettings(settings);
  }
}
