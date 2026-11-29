'use client';
import type { ReactNode } from 'react';
import { useLanguage } from '../i18n/use-language';
import { LanguageSwitcher } from '../i18n/language-switcher';

export function SiteShell({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <>
      <header>
        <a href="/">Magic bands</a>
        <span>{t('tagline')}</span>
        <LanguageSwitcher />
      </header>
      {children}
      <footer>{t('footer')}</footer>
    </>
  );
}
