import type { ManagedProduct, ProductInput } from '@magic/contracts';
export abstract class ProductStore {
  abstract list(): Promise<ManagedProduct[]>;
  abstract detail(id: string): Promise<ManagedProduct>;
  abstract save(
    product: ProductInput,
    target?: { id: string; revision: number },
  ): Promise<ManagedProduct>;
  abstract archive(id: string, revision: number): Promise<void>;
}
