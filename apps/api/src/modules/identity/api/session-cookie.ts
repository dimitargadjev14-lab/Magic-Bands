import { sessionSeconds } from '../application/session-token';

export function sessionCookie(token: string, active: boolean) {
  const secure = process.env.APP_ENV === 'production' ? '; Secure' : '';
  return `magic_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${active ? sessionSeconds : 0}${secure}`;
}
