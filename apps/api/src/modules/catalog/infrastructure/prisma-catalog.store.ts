import { Inject, Injectable } from '@nestjs/common';
import { catalogSchema } from '@magic/contracts';
import { DatabaseService } from '../../../infrastructure/database.service';
import { CatalogStore } from '../application/catalog.store';

@Injectable()
export class PrismaCatalogStore extends CatalogStore {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }
  async list() {
    return catalogSchema.parse(
      await this.database.product.findMany({
        where: { active: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, priceCents: true, currency: true },
      }),
    );
  }
}
