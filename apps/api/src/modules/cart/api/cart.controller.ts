import { BadRequestException, Body, Controller, Header, Inject, Post } from '@nestjs/common';
import { cartRequestSchema } from '@magic/contracts';
import { QuoteCartService } from '../application/quote-cart.service';
@Controller('cart')
export class CartController {
  constructor(@Inject(QuoteCartService) private readonly service: QuoteCartService) {}
  @Post('quote')
  @Header('Cache-Control', 'no-store')
  quote(@Body() body: unknown) {
    const parsed = cartRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('INVALID_CART');
    return this.service.quote(parsed.data.items);
  }
}
