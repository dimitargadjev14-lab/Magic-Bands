import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { ProductFacade } from '../application/product.facade';
@Controller('products')
export class ProductDetailController {
  constructor(@Inject(ProductFacade) private readonly products: ProductFacade) {}
  @Get(':id')
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.products.detail(id);
  }
}
