import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { CartController } from './api/cart.controller';
import { QuoteCartService } from './application/quote-cart.service';
import { CartStore } from './application/cart.store';
import { PrismaCartStore } from './infrastructure/prisma-cart.store';
@Module({
  imports: [DatabaseModule],
  controllers: [CartController],
  providers: [QuoteCartService, { provide: CartStore, useClass: PrismaCartStore }],
  exports: [QuoteCartService],
})
export class CartModule {}
