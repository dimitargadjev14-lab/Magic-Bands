import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { productInputSchema, productUpdateSchema, productArchiveSchema } from '@magic/contracts';
import { AuthGuard } from '../../identity/public';
import { OriginGuard } from '../../identity/public';
import { PermissionGuard, RequirePermission } from '../../identity/public';
import { ProductFacade } from '../application/product.facade';
@Controller('admin/products')
@UseGuards(OriginGuard, AuthGuard, PermissionGuard)
export class ProductAdminController {
  constructor(@Inject(ProductFacade) private readonly products: ProductFacade) {}
  @Get()
  @RequirePermission('catalog:manage')
  @Header('Cache-Control', 'no-store')
  list() {
    return this.products.list();
  }
  @Post()
  @RequirePermission('catalog:manage')
  create(@Body() body: unknown) {
    const parsed = productInputSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('INVALID_PRODUCT');
    return this.products.save(parsed.data);
  }
  @Patch(':id')
  @RequirePermission('catalog:manage')
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: unknown) {
    const parsed = productUpdateSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('INVALID_PRODUCT');
    return this.products.save(parsed.data.product, { id, revision: parsed.data.revision });
  }
  @Post(':id/archive')
  @RequirePermission('catalog:manage')
  async archive(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: unknown) {
    const parsed = productArchiveSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    await this.products.archive(id, parsed.data.revision);
    return { ok: true };
  }
}
