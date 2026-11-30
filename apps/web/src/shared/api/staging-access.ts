import { createHash, timingSafeEqual } from 'node:crypto';

export function stagingAccess(
  authorization: string | null,
  env: Record<string, string | undefined>,
) {
  if (env.APP_ENV !== 'staging') return true;
  if (!env.STAGING_USERNAME || !env.STAGING_PASSWORD || env.STAGING_PASSWORD.length < 24)
    return false;
  if (!authorization?.startsWith('Basic ')) return false;
  const supplied = Buffer.from(authorization.slice(6), 'base64').toString('utf8');
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(
    digest(supplied),
    digest(`${env.STAGING_USERNAME}:${env.STAGING_PASSWORD}`),
  );
}
