import { Inject, Injectable } from '@nestjs/common';
import type { ProductInput } from '@magic/contracts';
import { ProductStore } from './product.store';
@Injectable()
export class ProductService {
  constructor(@Inject(ProductStore) private readonly store: ProductStore) {}
  list() {
    return this.store.list();
  }
  detail(id: string) {
    return this.store.detail(id);
  }
  save(product: ProductInput, target?: { id: string; revision: number }) {
    return this.store.save(product, target);
  }
  archive(id: string, revision: number) {
    return this.store.archive(id, revision);
  }
}
