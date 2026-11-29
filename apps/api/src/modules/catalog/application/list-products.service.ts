import { Inject, Injectable } from '@nestjs/common';
import { CatalogStore } from './catalog.store';

@Injectable()
export class ListProductsService {
  constructor(@Inject(CatalogStore) private readonly store: CatalogStore) {}
  execute() {
    return this.store.list();
  }
}
