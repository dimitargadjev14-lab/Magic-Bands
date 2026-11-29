import type { ManagedProduct } from '@magic/contracts';
export abstract class CartStore {
  abstract products(ids: string[]): Promise<ManagedProduct[]>;
}
