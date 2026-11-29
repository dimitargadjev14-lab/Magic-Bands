import type { Locale } from '@magic/contracts';

export const localeCookie = 'magic_locale';
export function normalizeLocale(value: string | undefined): Locale {
  return value === 'en' ? 'en' : 'bg';
}
export function persistLocale(locale: Locale, target: Document, protocol: string) {
  target.cookie = `${localeCookie}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${protocol === 'https:' ? '; Secure' : ''}`;
}
