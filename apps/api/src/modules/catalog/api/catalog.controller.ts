import { Controller, Get, Inject } from '@nestjs/common';
import { ListProductsService } from '../application/list-products.service';

@Controller('products')
export class CatalogController {
  constructor(@Inject(ListProductsService) private readonly products: ListProductsService) {}
  @Get()
  list() {
    return this.products.execute();
  }
}
