import { createInstance } from 'i18next';
import type { Locale } from '@magic/contracts';
import { createResources } from './resources';

export function createLanguageInstance(locale: Locale) {
  const instance = createInstance();
  void instance.init({
    lng: locale,
    supportedLngs: ['bg', 'en'],
    fallbackLng: 'bg',
    resources: createResources(),
    ns: ['common', 'catalog', 'auth', 'admin', 'products', 'cart', 'checkout'],
    defaultNS: 'common',
    initAsync: false,
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });
  return instance;
}
