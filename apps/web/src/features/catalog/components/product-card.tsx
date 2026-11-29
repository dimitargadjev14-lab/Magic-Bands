import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
import { productName } from '../product-label';
import type { Product } from '@magic/contracts';

export function ProductCard({ product }: { product: Product }) {
  const { locale } = useLanguage();
  const { t } = useTranslation('catalog');
  return (
    <article className="product-card">
      <div className="bracelet" aria-hidden="true">
        ✳
      </div>
      <p className="eyebrow">{t('handmade')}</p>
      <h2>{productName(product, locale)}</h2>
      <p>
        {new Intl.NumberFormat(locale, { style: 'currency', currency: product.currency }).format(
          product.priceCents / 100,
        )}
      </p>
    </article>
  );
}
