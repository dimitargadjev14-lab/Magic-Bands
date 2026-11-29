import { Module } from '@nestjs/common';
import { CartModule } from '../cart/cart.module';
import { ShippingController } from './api/shipping.controller';
import { ShippingService } from './application/shipping.service';
import { ShippingGateway } from './application/shipping.gateway';
import { EcontShippingGateway } from './infrastructure/econt-shipping.gateway';

@Module({
  imports: [CartModule],
  controllers: [ShippingController],
  providers: [ShippingService, { provide: ShippingGateway, useClass: EcontShippingGateway }],
  exports: [ShippingService],
})
export class ShippingModule {}
