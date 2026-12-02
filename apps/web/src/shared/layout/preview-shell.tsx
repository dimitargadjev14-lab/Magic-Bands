'use client';
import type { ReactNode } from 'react';
import { LanguageSwitcher } from '../i18n/language-switcher';
import { useTranslation } from 'react-i18next';

export function PreviewShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation('common');
  return (
    <div className="preview-shell">
      <a className="skip-link" href="#main-content">
        {t('skip')}
      </a>
      <header className="container preview-header">
        <a className="preview-brand" href="/">
          good little things<span aria-hidden="true">✳</span>
        </a>
        <LanguageSwitcher />
      </header>
      {children}
      <footer className="container preview-footer">{t('previewFooter')}</footer>
    </div>
  );
}
