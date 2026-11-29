import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { IdentityModule } from '../identity/identity.module';
import { CartModule } from '../cart/cart.module';
import { ShippingModule } from '../shipping/shipping.module';
import { CheckoutController } from './api/checkout.controller';
import { CheckoutService } from './application/checkout.service';
import { OrderMailer, OrderStore } from './application/order.store';
import { OrderWorker } from './application/order-worker.service';
import { PrismaOrderStore } from './infrastructure/prisma-order.store';
import { SmtpOrderMailer } from './infrastructure/smtp-order.mailer';
@Module({
  imports: [DatabaseModule, IdentityModule, CartModule, ShippingModule],
  controllers: [CheckoutController],
  providers: [
    CheckoutService,
    OrderWorker,
    { provide: OrderStore, useClass: PrismaOrderStore },
    { provide: OrderMailer, useClass: SmtpOrderMailer },
  ],
})
export class CheckoutModule {}
