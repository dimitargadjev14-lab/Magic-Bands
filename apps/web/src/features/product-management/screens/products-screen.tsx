'use client';
import { Toast } from '../../../shared/feedback/toast';
import type { ManagedProduct } from '@magic/contracts';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
import { ProductGrid } from '../components/product-grid';
import { useProducts } from '../hooks/use-products';
import { ProductEditor } from '../components/product-editor';
export function ProductsScreen() {
  const { t } = useTranslation('products');
  const state = useProducts();
  const { locale } = useLanguage();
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
          <ProductGrid state={state} />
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
      {(state.save.isError || state.archive.isError) && <Toast error>{t('saveError')}</Toast>}
      {(state.save.isSuccess || state.archive.isSuccess) && <Toast>{t('saved')}</Toast>}
    </>
  );
}
