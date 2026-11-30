import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { accountListQuerySchema, storeSettingsSchema } from '@magic/contracts';
import { AuthGuard } from '../../identity/public';
import { OriginGuard } from '../../identity/public';
import { PermissionGuard, RequirePermission } from '../../identity/public';
import { AdministrationFacade } from '../application/administration.facade';

@Controller('admin')
@UseGuards(OriginGuard, AuthGuard, PermissionGuard)
export class AdministrationController {
  constructor(@Inject(AdministrationFacade) private readonly service: AdministrationFacade) {}
  @Get('overview')
  @Header('Cache-Control', 'no-store')
  @RequirePermission('catalog:manage')
  overview() {
    return this.service.overview();
  }
  @Get('accounts')
  @Header('Cache-Control', 'no-store')
  @RequirePermission('roles:manage')
  accounts(@Query() query: unknown) {
    const parsed = accountListQuerySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException();
    return this.service.accounts(parsed.data.search, parsed.data.page);
  }
  @Get('audit')
  @Header('Cache-Control', 'no-store')
  @RequirePermission('roles:manage')
  audit() {
    return this.service.audit();
  }
  @Patch('settings')
  @RequirePermission('settings:manage')
  updateSettings(@Body() body: unknown) {
    const parsed = storeSettingsSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    return this.service.updateSettings(parsed.data);
  }
}
