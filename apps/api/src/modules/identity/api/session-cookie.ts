import { sessionSeconds } from '../application/session-token';
import { isHosted } from '../../../deployment-env';

export function sessionCookie(token: string, active: boolean) {
  const secure = isHosted(process.env) ? '; Secure' : '';
  return `magic_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${active ? sessionSeconds : 0}${secure}`;
}
