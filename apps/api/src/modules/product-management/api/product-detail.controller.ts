import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { ProductService } from '../application/product.service';
@Controller('products')
export class ProductDetailController {
  constructor(@Inject(ProductService) private readonly products: ProductService) {}
  @Get(':id')
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.products.detail(id);
  }
}
