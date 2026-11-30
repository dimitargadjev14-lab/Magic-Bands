import { HealthModule } from './modules/health/health.module';
import { OrdersModule } from './modules/orders/orders.module';
import { GridModule } from './modules/data-grid/grid.module';
import { CartModule } from './modules/cart/cart.module';
import { ShippingModule } from './modules/shipping/shipping.module';
import { CheckoutModule } from './modules/checkout/checkout.module';
import { MediaModule } from './modules/media/media.module';
import { ProductManagementModule } from './modules/product-management/product-management.module';
import { AdministrationModule } from './modules/administration/administration.module';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { IdentityModule } from './modules/identity/identity.module';
import { Module } from '@nestjs/common';
import { DatabaseModule } from './infrastructure/database.module';
import { CatalogController } from './modules/catalog/api/catalog.controller';
import { CatalogStore } from './modules/catalog/application/catalog.store';
import { ListProductsService } from './modules/catalog/application/list-products.service';
import { PrismaCatalogStore } from './modules/catalog/infrastructure/prisma-catalog.store';

@Module({
  imports: [
    GridModule,
    OrdersModule,
    HealthModule,
    CheckoutModule,
    ShippingModule,
    CartModule,
    MediaModule,
    ProductManagementModule,
    AdministrationModule,
    DatabaseModule,
    IdentityModule,
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
  ],
  controllers: [CatalogController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    ListProductsService,
    { provide: CatalogStore, useClass: PrismaCatalogStore },
  ],
})
export class AppModule {}
