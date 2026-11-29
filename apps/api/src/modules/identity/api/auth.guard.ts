import { Inject, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Profile } from '@magic/contracts';
import { SessionService } from '../application/session.service';

export type AuthenticatedRequest = { headers: { cookie?: string }; profile: Profile };
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(SessionService) private readonly identity: SessionService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.profile = await this.identity.authenticate(request.headers.cookie);
    return true;
  }
}
