import { Inject, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database.service';
import {
  mapManagedProduct,
  productRelations,
} from '../../product-management/infrastructure/managed-product.mapper';
import { CartStore } from '../application/cart.store';
@Injectable()
export class PrismaCartStore extends CartStore {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {
    super();
  }
  async products(ids: string[]) {
    return (
      await this.db.product.findMany({
        where: { id: { in: ids }, active: true },
        include: productRelations,
      })
    ).map(mapManagedProduct);
  }
}
