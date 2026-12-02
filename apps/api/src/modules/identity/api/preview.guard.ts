import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { SessionFacade } from '../application/session.facade';
import { previewEmailAllowed } from '@magic/contracts';

@Injectable()
export class PreviewGuard implements CanActivate {
  constructor(@Inject(SessionFacade) private readonly sessions: SessionFacade) {}

  async canActivate(context: ExecutionContext) {
    if (process.env.STAGING_ACCESS_MODE !== 'accounts') return true;
    const request = context.switchToHttp().getRequest<{
      method: string;
      path: string;
      headers: { cookie?: string };
      body?: { email?: unknown };
    }>();
    if (
      ['GET', 'HEAD'].includes(request.method) &&
      ['/health/live', '/health/ready'].includes(request.path)
    )
      return true;
    if (request.method === 'POST') {
      if (['/auth/reset', '/auth/verify', '/auth/logout'].includes(request.path)) return true;
      if (
        ['/auth/login', '/auth/request-reset', '/auth/request-verification'].includes(request.path)
      ) {
        this.requireAllowed(request.body?.email);
        return true;
      }
    }
    const profile = await this.sessions.authenticate(request.headers.cookie);
    this.requireAllowed(profile.email);
    return true;
  }

  private requireAllowed(email: unknown) {
    if (!previewEmailAllowed(email, process.env.PREVIEW_EMAILS)) throw new UnauthorizedException();
  }
}
