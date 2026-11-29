import { ForbiddenException, Inject, Injectable, SetMetadata } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasPermission } from '../domain/permissions';
import type { Permission } from '../domain/permissions';
import type { AuthenticatedRequest } from './auth.guard';

export const RequirePermission = (permission: Permission) => SetMetadata('permission', permission);
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext) {
    const permission = this.reflector.get<Permission | undefined>(
      'permission',
      context.getHandler(),
    );
    const profile = context.switchToHttp().getRequest<Partial<AuthenticatedRequest>>().profile;
    if (!permission || !profile || !hasPermission(profile.role, permission))
      throw new ForbiddenException();
    return true;
  }
}
