'use client';
import type { ManagedProduct } from '@magic/contracts';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
import { useProducts } from '../hooks/use-products';
import { ProductEditor } from '../components/product-editor';
export function ProductsScreen() {
  const { t } = useTranslation('products');
  const { locale } = useLanguage();
  const state = useProducts();
  return (
    <>
      {state.editing ? (
        <ProductEditor
          key={state.editing === 'new' ? 'new' : state.editing.id}
          initial={state.editing === 'new' ? null : state.editing}
          pending={state.save.isPending}
          save={state.save.mutate}
          cancel={() => state.edit(null)}
        />
      ) : (
        <>
          <button onClick={() => state.edit('new')}>{t('create')}</button>
          <label className="search">
            {t('search')}
            <input
              type="search"
              value={state.search}
              onChange={(e) => state.setSearch(e.target.value)}
            />
          </label>
          {state.query.isPending && <p role="status">{t('loading')}</p>}
          {state.query.isError && (
            <div role="alert">
              {t('loadError')}
              <button onClick={() => void state.query.refetch()}>{t('retry')}</button>
            </div>
          )}
          <p>{t('listHelp')}</p>
          <div className="managed-products">
            {state.products.map((product) => (
              <article key={product.id}>
                <h2>{product.names[locale]}</h2>
                <p>{product.active ? t('published') : t('draft')}</p>
                <p>{product.variants.map((v) => v.sku).join(', ')}</p>
                <button onClick={() => state.edit(product)}>{t('edit')}</button>
                {product.active && (
                  <button onClick={() => state.setArchiveTarget(product)}>{t('archive')}</button>
                )}
              </article>
            ))}
          </div>
          {state.archiveTarget && (
            <div role="group" aria-label={t('archiveConfirm')}>
              <p>
                {t('archiveConfirm')} {state.archiveTarget.names[locale]}
              </p>
              <button
                disabled={state.archive.isPending}
                onClick={() => {
                  state.archive.mutate(state.archiveTarget as ManagedProduct);
                }}
              >
                {t('confirm')}
              </button>
              <button onClick={() => state.setArchiveTarget(null)}>{t('cancel')}</button>
            </div>
          )}
        </>
      )}
      {(state.save.isError || state.archive.isError) && <p role="alert">{t('saveError')}</p>}
      {(state.save.isSuccess || state.archive.isSuccess) && <p role="status">{t('saved')}</p>}
    </>
  );
}
