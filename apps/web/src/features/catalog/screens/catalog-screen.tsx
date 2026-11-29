'use client';
import { useTranslation } from 'react-i18next';
import { Button } from '@magic/ui';
import { ProductCard } from '../components/product-card';
import { useCatalog } from '../hooks/use-catalog';

export function CatalogScreen() {
  const { t } = useTranslation('catalog');
  const catalog = useCatalog();
  return (
    <main>
      <p className="eyebrow">{t('eyebrow')}</p>
      <h1>{t('title')}</h1>
      <p>{t('description')}</p>
      <label className="search">
        {t('search')}
        <input
          type="search"
          value={catalog.search}
          onChange={(event) => catalog.setSearch(event.target.value)}
        />
      </label>
      {catalog.loading && <p role="status">{t('loading')}</p>}
      {catalog.failed && (
        <div role="alert">
          <p>{t('error')}</p>
          <Button onClick={catalog.retry}>{t('retry')}</Button>
        </div>
      )}
      {!catalog.loading && !catalog.failed && catalog.products.length === 0 && (
        <p role="status">{t('empty')}</p>
      )}
      <section className="products" aria-label={t('products')}>
        {catalog.products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </section>
      <p className="notice">{t('notice')}</p>
    </main>
  );
}
