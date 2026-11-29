'use client';
import { AddToCart } from '../../cart';
import type { ManagedProduct } from '@magic/contracts';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
import { mediaUrl } from '../../../shared/media/media-url';
import { useProduct } from '../hooks/use-product';
import { productStructuredData } from '../product-metadata';
export function ProductScreen({ initial }: { initial: ManagedProduct }) {
  const { t } = useTranslation('products');
  const { locale } = useLanguage();
  const { query, variant, setSku } = useProduct(initial);
  if (query.isError)
    return (
      <main id="main-content" className="container product-detail">
        <p role="alert">{t('loadError')}</p>
        <button onClick={() => void query.refetch()}>{t('retry')}</button>
        <a href="/#catalog">{t('back')}</a>
      </main>
    );
  const product = query.data;
  return (
    <main id="main-content" tabIndex={-1} className="container product-detail">
      <a href="/#catalog">{t('back')}</a>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: productStructuredData(product, locale) }}
      />
      <div className="product-detail-grid">
        <div>
          {product.images.length === 0 && (
            <div className="product-art">
              <span className="image-label">{t('noPhoto')}</span>
            </div>
          )}
          {product.images.map((id) => (
            <img
              key={id}
              className="product-detail-photo"
              src={mediaUrl(id)}
              alt={product.names[locale]}
              width={800}
              height={800}
            />
          ))}
        </div>
        <section>
          <p className="eyebrow">{product.category[locale]}</p>
          <h1>{product.names[locale]}</h1>
          <p className="product-description">{product.descriptions[locale]}</p>
          <label>
            {t('chooseVariant')}
            <select value={variant?.sku ?? ''} onChange={(e) => setSku(e.target.value)}>
              {product.variants.map((v) => (
                <option key={v.sku} value={v.sku}>
                  {v.names[locale]}
                </option>
              ))}
            </select>
          </label>
          {variant && (
            <>
              {!product.customizable && (
                <p className="product-price">
                  {new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(
                    (variant.priceCents ?? 0) / 100,
                  )}
                </p>
              )}
              <p>SKU: {variant.sku}</p>
              <p>
                {variant.fulfillment === 'stock'
                  ? variant.stock
                    ? t('availability', { count: variant.stock })
                    : t('outOfStock')
                  : t(variant.fulfillment)}
              </p>
            </>
          )}
          <AddToCart product={product} sku={variant?.sku ?? ''} />
        </section>
      </div>
    </main>
  );
}
