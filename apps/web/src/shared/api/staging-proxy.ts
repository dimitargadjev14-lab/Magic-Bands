import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { stagingAccess } from './staging-access';
import {
  createStagingSession,
  validStagingSession,
  stagingCookie,
  stagingSessionSeconds,
} from './staging-session';

export function stagingProxy(request: NextRequest) {
  if (request.nextUrl.pathname === '/health/live' && ['GET', 'HEAD'].includes(request.method))
    return NextResponse.next();
  const hasSession = validStagingSession(request.cookies.get(stagingCookie)?.value, process.env);
  if (!hasSession && !stagingAccess(request.headers.get('authorization'), process.env))
    return new NextResponse('Staging access required', {
      status: 401,
      headers: {
        'WWW-Authenticate': 'Basic realm="Magic Bands staging", charset="UTF-8"',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  if (process.env.APP_ENV !== 'staging') return NextResponse.next();
  const headers = new Headers(request.headers);
  headers.delete('authorization');
  request.cookies.delete(stagingCookie);
  headers.set('cookie', request.cookies.toString());
  const response = NextResponse.next({ request: { headers } });
  if (!hasSession)
    response.cookies.set(stagingCookie, createStagingSession(process.env), {
      httpOnly: true,
      secure: request.nextUrl.protocol === 'https:',
      sameSite: 'strict',
      path: '/',
      maxAge: stagingSessionSeconds,
    });
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}
