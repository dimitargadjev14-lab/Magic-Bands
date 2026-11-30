import { serverOrigin } from './server-origin';

export async function apiRewrites() {
  return [{ source: '/api/:path*', destination: `${serverOrigin()}/:path*` }];
}
