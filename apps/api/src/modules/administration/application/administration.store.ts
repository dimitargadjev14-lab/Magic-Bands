import type { AccountList, AdminOverview, RoleAudit, StoreSettings } from '@magic/contracts';

export abstract class AdministrationStore {
  abstract overview(): Promise<AdminOverview>;
  abstract accounts(search: string, page: number): Promise<AccountList>;
  abstract audit(): Promise<RoleAudit>;
  abstract settings(): Promise<StoreSettings>;
  abstract updateSettings(settings: StoreSettings): Promise<StoreSettings>;
}
