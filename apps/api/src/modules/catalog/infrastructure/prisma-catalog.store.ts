import { Inject, Injectable } from '@nestjs/common';
import { mapProduct } from './product.mapper';
import { DatabaseService } from '../../../infrastructure/database.service';
import { CatalogStore } from '../application/catalog.store';

@Injectable()
export class PrismaCatalogStore extends CatalogStore {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }
  async list() {
    const records = await this.database.product.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        priceCents: true,
        currency: true,
        images: true,
        categoryBg: true,
        categoryEn: true,
        translations: { select: { locale: true, name: true } },
      },
    });
    return records.map(mapProduct);
  }
}
