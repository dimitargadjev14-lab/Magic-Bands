import type { ProductInput } from '@magic/contracts';
import type { ProductStore } from './product.store';
type Dependencies = { store: ProductStore };
export function list(deps: Dependencies) {
  return deps.store.list();
}
export function detail(deps: Dependencies, id: string) {
  return deps.store.detail(id);
}
export function save(
  deps: Dependencies,
  product: ProductInput,
  target?: { id: string; revision: number },
) {
  return deps.store.save(product, target);
}
export function archive(deps: Dependencies, id: string, revision: number) {
  return deps.store.archive(id, revision);
}
