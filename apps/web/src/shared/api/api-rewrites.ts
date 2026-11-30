import { serverOrigin, httpOrigin } from './server-origin';

export async function apiRewrites() {
  const routes = [{ source: '/api/:path*', destination: `${serverOrigin()}/:path*` }];
  if (process.env.APP_ENV === 'staging' && process.env.TEST_MAIL_ORIGIN)
    routes.push(
      {
        source: '/test-mail',
        destination: `${httpOrigin(process.env.TEST_MAIL_ORIGIN)}/test-mail/`,
      },
      {
        source: '/test-mail/:path*',
        destination: `${httpOrigin(process.env.TEST_MAIL_ORIGIN)}/test-mail/:path*`,
      },
    );
  return routes;
}
