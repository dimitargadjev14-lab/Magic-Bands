import type { Product } from '@magic/contracts';

export abstract class CatalogStore {
  abstract list(): Promise<Product[]>;
}
