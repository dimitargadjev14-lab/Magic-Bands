import { profileSchema } from '@magic/contracts';
import type { Locale } from '@magic/contracts';

export function createIdentityClient() {
  async function request(path: string, body?: unknown, signal?: AbortSignal) {
    const response = await globalThis.fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4100'}${path}`,
      {
        method: body === undefined ? 'GET' : 'POST',
        credentials: 'include',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
    );
    if (response.status === 401 && body === undefined) return null;
    if (!response.ok) throw new Error('AUTH_FAILED');
    return response.json();
  }
  return {
    async profile(signal?: AbortSignal) {
      const data = await request('/identity/me', undefined, signal);
      return data === null ? null : profileSchema.parse(data);
    },
    login: (email: string, password: string) => request('/auth/login', { email, password }),
    register: (email: string, password: string, locale: Locale) =>
      request('/auth/register', { email, password, locale }),
    reset: (email: string, locale: Locale) => request('/auth/request-reset', { email, locale }),
    resend: (email: string, locale: Locale) =>
      request('/auth/request-verification', { email, locale }),
    verify: (token: string) => request('/auth/verify', { token }),
    newPassword: (token: string, password: string) => request('/auth/reset', { token, password }),
    logout: () => request('/auth/logout', {}),
  };
}
