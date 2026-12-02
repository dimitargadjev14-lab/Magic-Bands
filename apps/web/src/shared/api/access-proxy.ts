import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { stagingProxy } from './staging-proxy';
import { previewSession } from './preview-client';

const publicAuth = [
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/request-reset',
  '/api/auth/request-verification',
  '/api/auth/reset',
  '/api/auth/verify',
];

export async function accessProxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete('x-magic-preview');
  if (process.env.STAGING_ACCESS_MODE !== 'accounts') return stagingProxy(request);
  headers.delete('authorization');
  const path = request.nextUrl.pathname;
  const read = ['GET', 'HEAD'].includes(request.method);
  const next = () => NextResponse.next({ request: { headers } });
  let response: NextResponse;
  if (publicRequest(path, request.method)) {
    response = next();
  } else {
    try {
      const signedIn = await previewSession(request.cookies.get('magic_session')?.value);
      if (signedIn) response = next();
      else if (
        read &&
        !path.startsWith('/api/') &&
        !path.startsWith('/test-mail') &&
        !path.startsWith('/_next/') &&
        path !== '/sitemap.xml'
      ) {
        headers.set('x-magic-preview', '1');
        if (path === '/account') response = next();
        else {
          const target = request.nextUrl.clone();
          target.pathname = '/preview';
          target.search = '';
          response = NextResponse.rewrite(target, { request: { headers } });
        }
      } else response = NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    } catch {
      response = new NextResponse('Temporarily unavailable. Please try again.', { status: 503 });
    }
  }
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}

function publicRequest(path: string, method: string) {
  const read = ['GET', 'HEAD'].includes(method);
  return (
    (read && (path === '/health/live' || path.startsWith('/_next/static/'))) ||
    (method === 'POST' && publicAuth.includes(path)) ||
    (read && path === '/api/identity/me')
  );
}
