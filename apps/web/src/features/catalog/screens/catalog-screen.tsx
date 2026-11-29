'use client';
import { useTranslation } from 'react-i18next';
import { Button } from '@magic/ui';
import { CatalogHero } from '../components/catalog-hero';
import { ProductCard } from '../components/product-card';
import { useCatalog } from '../hooks/use-catalog';

export function CatalogScreen() {
  const { t } = useTranslation('catalog');
  const catalog = useCatalog();
  return (
    <main id="main-content" tabIndex={-1}>
      <CatalogHero />
      <section className="container catalog-section" id="catalog" aria-labelledby="catalog-title">
        <div className="catalog-heading">
          <div>
            <p className="eyebrow">{t('collectionEyebrow')}</p>
            <h2 id="catalog-title">{t('products')}</h2>
          </div>
          <label className="search">
            {t('search')}
            <input
              type="search"
              value={catalog.search}
              onChange={(event) => catalog.setSearch(event.target.value)}
            />
          </label>
        </div>
        {catalog.loading && (
          <p className="catalog-state" role="status">
            {t('loading')}
          </p>
        )}
        {catalog.failed && (
          <div className="catalog-state" role="alert">
            <p>{t('error')}</p>
            <Button onClick={catalog.retry}>{t('retry')}</Button>
          </div>
        )}
        {!catalog.loading && !catalog.failed && catalog.products.length === 0 && (
          <p className="catalog-state" role="status">
            {t('empty')}
          </p>
        )}
        <section className="products" aria-label={t('products')}>
          {catalog.products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </section>
        <p className="notice">{t('notice')}</p>
      </section>
      <section className="story" id="story" aria-labelledby="story-title">
        <div className="container story-content">
          <h2 id="story-title">{t('storyTitle')}</h2>
          <p>{t('storyDescription')}</p>
        </div>
      </section>
    </main>
  );
}
