import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
import { DataGrid } from '../../../shared/data-grid/data-grid';
import type { useProducts } from '../hooks/use-products';
export function ProductGrid({ state }: { state: ReturnType<typeof useProducts> }) {
  const { t } = useTranslation('products');
  const { t: common } = useTranslation('common');
  const { locale } = useLanguage();
  const grid = state.grid;
  return (
    <DataGrid
      title={t('admin:products')}
      searchLabel={t('search')}
      {...grid}
      loading={grid.query.isPending}
      failed={grid.query.isError}
      retry={() => void grid.query.refetch()}
      total={grid.query.data?.total ?? 0}
      rows={state.products}
      rowId={(row) => row.id}
      filters={[
        { value: 'all', label: common('all') },
        { value: 'published', label: t('published') },
        { value: 'draft', label: t('draft') },
      ]}
      columns={[
        { title: common('sortName'), cell: (product) => <strong>{product.names[locale]}</strong> },
        { title: 'SKU', cell: (product) => product.variants.map((v) => v.sku).join(', ') },
        {
          title: t('published'),
          cell: (product) => (
            <span className={`status-badge ${product.active ? 'is-active' : ''}`}>
              {product.active ? t('published') : t('draft')}
            </span>
          ),
        },
        {
          title: t('edit'),
          cell: (product) => (
            <div className="grid-actions">
              <button onClick={() => state.edit(product)}>{t('edit')}</button>
              {product.active && (
                <button
                  className="button-secondary"
                  onClick={() => state.setArchiveTarget(product)}
                >
                  {t('archive')}
                </button>
              )}
            </div>
          ),
        },
      ]}
    />
  );
}
