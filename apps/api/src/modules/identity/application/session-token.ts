import { createHash, randomBytes } from 'node:crypto';

export const sessionSeconds = 7 * 24 * 60 * 60;
export function newToken() {
  return randomBytes(32).toString('hex');
}
export function tokenDigest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
export function readSession(cookie: string | undefined) {
  return /(?:^|;\s*)magic_session=([a-f0-9]{64})(?:;|$)/.exec(cookie ?? '')?.[1];
}
