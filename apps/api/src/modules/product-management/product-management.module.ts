import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { IdentityModule } from '../identity/public-module';
import { ProductAdminController } from './api/product-admin.controller';
import { ProductDetailController } from './api/product-detail.controller';
import { ProductFacade } from './application/product.facade';
import { ProductStore } from './application/product.store';
import { PrismaProductStore } from './infrastructure/prisma-product.store';
@Module({
  imports: [DatabaseModule, IdentityModule],
  controllers: [ProductAdminController, ProductDetailController],
  providers: [ProductFacade, { provide: ProductStore, useClass: PrismaProductStore }],
})
export class ProductManagementModule {}
