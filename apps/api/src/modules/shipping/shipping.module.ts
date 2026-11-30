import { DeliveryQuoter } from './delivery-quoter';
import { Module } from '@nestjs/common';
import { CartModule } from '../cart/public-module';
import { ShippingController } from './api/shipping.controller';
import { ShippingFacade } from './application/shipping.facade';
import { ShippingGateway } from './application/shipping.gateway';
import { EcontShippingGateway } from './infrastructure/econt-shipping.gateway';

@Module({
  imports: [CartModule],
  controllers: [ShippingController],
  providers: [
    { provide: DeliveryQuoter, useExisting: ShippingFacade },
    ShippingFacade,
    { provide: ShippingGateway, useClass: EcontShippingGateway },
  ],
  exports: [DeliveryQuoter, ShippingFacade],
})
export class ShippingModule {}
