import { createHmac, timingSafeEqual } from 'node:crypto';

export const stagingCookie = 'magic_staging_access';
export const stagingSessionSeconds = 8 * 60 * 60;
type Environment = Record<string, string | undefined>;

function signature(expires: string, env: Environment) {
  if (!env.STAGING_PASSWORD) throw new Error('Missing staging signing key');
  return createHmac('sha256', env.STAGING_PASSWORD)
    .update(JSON.stringify(['magic-staging-v1', env.STAGING_USERNAME, expires]))
    .digest('hex');
}

export function createStagingSession(env: Environment, now = Date.now()) {
  const expires = String(Math.floor(now / 1000) + stagingSessionSeconds);
  return `${expires}.${signature(expires, env)}`;
}

export function validStagingSession(value: string | undefined, env: Environment, now = Date.now()) {
  if (!env.STAGING_USERNAME || !env.STAGING_PASSWORD || env.STAGING_PASSWORD.length < 24)
    return false;
  if (!value || !/^\d{10}\.[a-f0-9]{64}$/.test(value)) return false;
  const expires = value.slice(0, 10);
  const supplied = value.slice(11);
  const remaining = Number(expires) - Math.floor(now / 1000);
  if (remaining <= 0 || remaining > stagingSessionSeconds) return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(signature(expires, env)));
}
