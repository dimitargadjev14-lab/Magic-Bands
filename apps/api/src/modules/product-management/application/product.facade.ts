import { Inject, Injectable } from '@nestjs/common';
import type { ProductInput } from '@magic/contracts';
import { ProductStore } from './product.store';
import * as operations from './product.use-cases';
@Injectable()
export class ProductFacade {
  private readonly dependencies: { store: ProductStore };
  constructor(@Inject(ProductStore) store: ProductStore) {
    this.dependencies = { store };
  }
  list() {
    return operations.list(this.dependencies);
  }
  detail(id: string) {
    return operations.detail(this.dependencies, id);
  }
  save(product: ProductInput, target?: { id: string; revision: number }) {
    return operations.save(this.dependencies, product, target);
  }
  archive(id: string, revision: number) {
    return operations.archive(this.dependencies, id, revision);
  }
}
