'use client';
import { Button } from '@magic/ui';
import { useLanguage } from './use-language';

export function LanguageSwitcher() {
  const { locale, changeLanguage, t } = useLanguage();
  const target = locale === 'bg' ? 'en' : 'bg';
  const label = target === 'en' ? 'English' : 'Български';
  return (
    <Button
      className="language-switcher"
      aria-label={t('switchLanguage', { language: label })}
      onClick={() => changeLanguage(target)}
    >
      <span aria-hidden="true">🌐</span> <span lang={target}>{label}</span>
    </Button>
  );
}
