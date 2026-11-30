import type { StoreSettings } from '@magic/contracts';
import type { AdministrationStore } from './administration.store';
type Dependencies = { store: AdministrationStore };
export function overview(deps: Dependencies) {
  return deps.store.overview();
}
export function accounts(deps: Dependencies, search: string, page: number) {
  return deps.store.accounts(search, page);
}
export function audit(deps: Dependencies) {
  return deps.store.audit();
}
export function settings(deps: Dependencies) {
  return deps.store.settings();
}
export function updateSettings(deps: Dependencies, settings: StoreSettings) {
  return deps.store.updateSettings(settings);
}
