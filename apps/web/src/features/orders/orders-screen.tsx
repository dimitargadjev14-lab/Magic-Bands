'use client';
import { formatDate, formatMoney } from '../../shared/i18n/format';
import { orderStatusSchema } from '@magic/contracts';
import { useTranslation } from 'react-i18next';
import { DataGrid } from '../../shared/data-grid/data-grid';
import { Toast } from '../../shared/feedback/toast';
import { useLanguage } from '../../shared/i18n/use-language';
import { useOrders } from './hooks/use-orders';
import { OrderDetail } from './components/order-detail';
import { OrderActions } from './components/order-actions';
export function OrdersScreen({ admin = false }: { admin?: boolean }) {
  const { t } = useTranslation('orders');
  const { t: common } = useTranslation('common');
  const { locale } = useLanguage();
  const state = useOrders(admin);
  return (
    <>
      {state.mutation.isError && (
        <Toast error key={state.mutation.submittedAt}>
          {t('error')}
        </Toast>
      )}
      {state.mutation.isSuccess && <Toast key={state.mutation.submittedAt}>{t('saved')}</Toast>}
      <DataGrid
        title={t('title')}
        searchLabel={t('search')}
        input={{ ...state.input, page: state.list.data?.page ?? state.input.page }}
        change={state.change}
        loading={state.list.isPending}
        failed={state.list.isError}
        retry={() => void state.list.refetch()}
        total={state.list.data?.total ?? 0}
        rows={state.list.data?.items ?? []}
        rowId={(row) => row.id}
        filters={[
          { value: 'all', label: common('all') },
          ...orderStatusSchema.options.map((value) => ({ value, label: t(`status.${value}`) })),
        ]}
        columns={[
          { title: t('date'), cell: (row) => formatDate(row.createdAt, locale) },
          {
            title: t('number'),
            cell: (row) => (
              <button
                className="order-number"
                data-order-id={row.id}
                onClick={() => state.select(row.id)}
              >
                {row.publicNumber}
              </button>
            ),
          },
          { title: t('statusLabel'), cell: (row) => t(`status.${row.status}`) },
          {
            title: t('total'),
            cell: (row) => formatMoney(row.totalCents, locale, 'EUR'),
          },
        ]}
      />
      {state.selected && (
        <>
          {state.detail.isPending && <p role="status">{common('loading')}</p>}
          {state.detail.isError && (
            <p role="alert">
              {common('loadError')}{' '}
              <button onClick={() => void state.detail.refetch()}>{common('retry')}</button>
            </p>
          )}
          {state.detail.data && (
            <>
              <OrderDetail order={state.detail.data} />
              {admin && <OrderActions state={state} order={state.detail.data} />}
            </>
          )}
        </>
      )}
    </>
  );
}
