import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { IdentityModule } from '../identity/public-module';
import { CartModule } from '../cart/public-module';
import { ShippingModule } from '../shipping/public-module';
import { CheckoutController } from './api/checkout.controller';
import { CheckoutFacade } from './application/checkout.facade';
import { OrderMailer, OrderStore } from './application/order.store';
import { OrderWorker } from './application/order-worker.service';
import { PrismaOrderStore } from './infrastructure/prisma-order.store';
import { TransactionalOrderMailer } from './infrastructure/transactional-order.mailer';
import { ClaimOrder, ClaimOrderStore } from './application/claim-order';
import { ClaimOrderController } from './api/claim-order.controller';
import { PrismaClaimOrderStore } from './infrastructure/prisma-claim-order.store';
@Module({
  imports: [DatabaseModule, IdentityModule, CartModule, ShippingModule],
  controllers: [CheckoutController, ClaimOrderController],
  providers: [
    ClaimOrder,
    { provide: ClaimOrderStore, useClass: PrismaClaimOrderStore },
    CheckoutFacade,
    OrderWorker,
    { provide: OrderStore, useClass: PrismaOrderStore },
    { provide: OrderMailer, useClass: TransactionalOrderMailer },
  ],
})
export class CheckoutModule {}
