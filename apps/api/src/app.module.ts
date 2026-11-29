import { Module } from '@nestjs/common';
import { DatabaseService } from './infrastructure/database.service';
import { CatalogController } from './modules/catalog/api/catalog.controller';
import { CatalogStore } from './modules/catalog/application/catalog.store';
import { ListProductsService } from './modules/catalog/application/list-products.service';
import { PrismaCatalogStore } from './modules/catalog/infrastructure/prisma-catalog.store';

@Module({
  controllers: [CatalogController],
  providers: [
    DatabaseService,
    ListProductsService,
    { provide: CatalogStore, useClass: PrismaCatalogStore },
  ],
})
export class AppModule {}
