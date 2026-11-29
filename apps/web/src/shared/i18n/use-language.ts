'use client';
import { useTranslation } from 'react-i18next';
import type { Locale } from '@magic/contracts';
import { normalizeLocale, persistLocale } from './locale';

export function useLanguage() {
  const { t, i18n } = useTranslation('common');
  const locale = normalizeLocale(i18n.language);
  function changeLanguage(next: Locale) {
    persistLocale(next, document, window.location.protocol);
    void i18n.changeLanguage(next);
  }
  return { locale, changeLanguage, t };
}
