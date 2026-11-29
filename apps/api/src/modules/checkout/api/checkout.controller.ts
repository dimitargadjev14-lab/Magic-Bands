import {
  BadRequestException,
  Body,
  Controller,
  Header,
  Headers,
  Inject,
  Post,
  UseGuards,
} from '@nestjs/common';
import { checkoutInputSchema, orderAccessSchema, placeOrderSchema } from '@magic/contracts';
import type { z } from 'zod';
import { OriginGuard } from '../../identity/api/origin.guard';
import { CheckoutService } from '../application/checkout.service';
function parse<T>(schema: z.ZodType<T>, body: unknown) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new BadRequestException('INVALID_CHECKOUT');
  return parsed.data;
}
@Controller('checkout')
@UseGuards(OriginGuard)
export class CheckoutController {
  constructor(@Inject(CheckoutService) private readonly service: CheckoutService) {}
  @Post('quote')
  @Header('Cache-Control', 'no-store')
  quote(@Body() body: unknown, @Headers('cookie') cookie?: string) {
    return this.service.quote(parse(checkoutInputSchema, body), cookie);
  }
  @Post('orders')
  @Header('Cache-Control', 'no-store')
  place(@Body() body: unknown, @Headers('cookie') cookie?: string) {
    return this.service.place(parse(placeOrderSchema, body), cookie);
  }
  @Post('receipt')
  @Header('Cache-Control', 'no-store')
  receipt(@Body() body: unknown) {
    return this.service.receipt(parse(orderAccessSchema, body).key);
  }
  @Post('cancel')
  @Header('Cache-Control', 'no-store')
  cancel(@Body() body: unknown) {
    return this.service.cancel(parse(orderAccessSchema, body).key);
  }
}
