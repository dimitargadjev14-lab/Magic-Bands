'use client';
import { useTranslation } from 'react-i18next';
export function ProductNotFound() {
  const { t } = useTranslation('products');
  return (
    <main id="main-content" className="container product-detail">
      <h1>404</h1>
      <p>{t('notFound')}</p>
      <a href="/#catalog">{t('back')}</a>
    </main>
  );
}
