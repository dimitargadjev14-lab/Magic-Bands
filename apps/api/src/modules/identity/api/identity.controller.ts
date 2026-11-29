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
  Req,
  UseGuards,
} from '@nestjs/common';
import { profileUpdateSchema, roleChangeSchema } from '@magic/contracts';
import { IdentityService } from '../application/identity.service';
import { OriginGuard } from './origin.guard';
import { AuthGuard } from './auth.guard';
import type { AuthenticatedRequest } from './auth.guard';
import { PermissionGuard, RequirePermission } from './permission.guard';

@Controller('identity')
@UseGuards(OriginGuard, AuthGuard)
export class IdentityController {
  constructor(@Inject(IdentityService) private readonly store: IdentityService) {}
  @Get('me')
  @Header('Cache-Control', 'no-store')
  me(@Req() request: AuthenticatedRequest) {
    return request.profile;
  }
  @Patch('me')
  update(@Req() request: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    return this.store.updateLocale(request.profile.id, parsed.data.locale);
  }
  @Patch('roles/:id')
  @UseGuards(PermissionGuard)
  @RequirePermission('roles:manage')
  changeRole(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const parsed = roleChangeSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    return this.store.changeRole(request.profile.id, id, parsed.data.role);
  }
}
