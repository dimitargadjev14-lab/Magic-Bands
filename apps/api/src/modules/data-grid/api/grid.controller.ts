import { Controller, Get, Header, Inject, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../identity/api/auth.guard';
import { OriginGuard } from '../../identity/api/origin.guard';
import { PermissionGuard, RequirePermission } from '../../identity/api/permission.guard';
import { GridService } from '../application/grid.service';
@Controller('admin/grid')
@UseGuards(OriginGuard, AuthGuard, PermissionGuard)
export class GridController {
  constructor(@Inject(GridService) private readonly service: GridService) {}
  @Get('accounts')
  @Header('Cache-Control', 'no-store')
  @RequirePermission('roles:manage')
  accounts(@Query() input: unknown) {
    return this.service.read('accounts', input);
  }
  @Get('audit')
  @Header('Cache-Control', 'no-store')
  @RequirePermission('roles:manage')
  audit(@Query() input: unknown) {
    return this.service.read('audit', input);
  }
  @Get('products')
  @Header('Cache-Control', 'no-store')
  @RequirePermission('catalog:manage')
  products(@Query() input: unknown) {
    return this.service.read('products', input);
  }
}
