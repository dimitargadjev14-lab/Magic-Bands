import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { shippingRequestSchema } from '@magic/contracts';
import { ShippingService } from '../application/shipping.service';

@Controller('shipping')
export class ShippingController {
  constructor(@Inject(ShippingService) private readonly service: ShippingService) {}
  @Get('cities')
  @Header('Cache-Control', 'public, max-age=3600')
  cities() {
    return this.service.cities();
  }
  @Get('cities/:cityId/offices')
  @Header('Cache-Control', 'public, max-age=3600')
  offices(@Param('cityId', ParseIntPipe) cityId: number) {
    if (cityId <= 0) throw new BadRequestException('INVALID_CITY');
    return this.service.offices(cityId);
  }
  @Post('quote')
  @Header('Cache-Control', 'no-store')
  quote(@Body() body: unknown) {
    const result = shippingRequestSchema.safeParse(body);
    if (!result.success) throw new BadRequestException('INVALID_SHIPPING_REQUEST');
    return this.service.quote(result.data.cart.items, result.data.delivery);
  }
}
