import type { Locale } from './locale';
export function formatDate(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Sofia',
  }).format(new Date(value));
}
export function formatMoney(cents: number, locale: Locale, currency = 'EUR') {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100);
}
