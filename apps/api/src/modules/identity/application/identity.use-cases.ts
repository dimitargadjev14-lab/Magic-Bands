import type { Role, Locale } from '@magic/contracts';
import type { IdentityStore } from './identity.store';
type Dependencies = { store: IdentityStore };
export function updateLocale(deps: Dependencies, id: string, locale: Locale) {
  return deps.store.updateLocale(id, locale);
}
export function changeRole(deps: Dependencies, actor: string, target: string, role: Role) {
  return deps.store.changeRole(actor, target, role);
}
