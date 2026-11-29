'use client';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import type { Locale } from '@magic/contracts';
import { createLanguageInstance } from './instance';
import { useLanguage } from './use-language';

function DocumentLanguage() {
  const { locale, t } = useLanguage();
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t('title');
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute('content', t('description'));
  }, [locale, t]);
  return null;
}
export function LanguageProvider({
  children,
  initialLocale = 'bg',
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [instance] = useState(() => createLanguageInstance(initialLocale));
  return (
    <I18nextProvider i18n={instance}>
      <DocumentLanguage />
      {children}
    </I18nextProvider>
  );
}
