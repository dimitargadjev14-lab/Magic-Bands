import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../../identity/public';
import type { AuthenticatedRequest } from '../../identity/public';
import { OriginGuard } from '../../identity/public';
import { PermissionGuard, RequirePermission } from '../../identity/public';
import { ManagementFacade } from '../application/management.facade';
@Controller('admin/orders')
@UseGuards(OriginGuard, AuthGuard, PermissionGuard)
export class ManagementController {
  constructor(@Inject(ManagementFacade) private readonly service: ManagementFacade) {}
  @Get()
  @Header('Cache-Control', 'no-store')
  @RequirePermission('orders:manage')
  list(@Query() input: unknown) {
    return this.service.list(input, { admin: true });
  }
  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @RequirePermission('orders:manage')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.detail(id, { admin: true });
  }
  @Post(':id')
  @Header('Cache-Control', 'no-store')
  @RequirePermission('orders:manage')
  change(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body() input: unknown,
  ) {
    return this.service.change(id, req.profile.id, input);
  }
}
@Controller('orders')
@UseGuards(OriginGuard, AuthGuard)
export class CustomerOrdersController {
  constructor(@Inject(ManagementFacade) private readonly service: ManagementFacade) {}
  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Query() input: unknown, @Req() req: AuthenticatedRequest) {
    return this.service.list(input, { customerId: req.profile.id });
  }
  @Post(':id')
  @Header('Cache-Control', 'no-store')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body() input: unknown,
  ) {
    return this.service.cancelOwn(id, req.profile.id, input);
  }
  @Get(':id')
  @Header('Cache-Control', 'no-store')
  detail(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    return this.service.detail(id, { customerId: req.profile.id });
  }
}
