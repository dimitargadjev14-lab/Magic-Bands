import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
import { DataGrid } from '../../../shared/data-grid/data-grid';
import { useDataGrid } from '../../../shared/data-grid/use-data-grid';
export function AuditScreen() {
  const { t } = useTranslation('admin');
  const { t: common } = useTranslation('common');
  const { locale } = useLanguage();
  const grid = useDataGrid('audit');
  return (
    <>
      <p>{t('auditHelp')}</p>
      <DataGrid
        title={t('audit')}
        searchLabel={t('searchEmail')}
        {...grid}
        loading={grid.query.isPending}
        failed={grid.query.isError}
        retry={() => void grid.query.refetch()}
        total={grid.query.data?.total ?? 0}
        rows={grid.query.data?.items ?? []}
        rowId={(row) => row.id}
        filters={[
          { value: 'all', label: common('all') },
          ...(['customer', 'admin', 'superadmin'] as const).map((value) => ({
            value,
            label: t(`role_${value}`),
          })),
        ]}
        columns={[
          {
            title: t('when'),
            cell: (row) => (
              <time dateTime={row.createdAt}>
                {new Intl.DateTimeFormat(locale, {
                  dateStyle: 'short',
                  timeStyle: 'short',
                  timeZone: 'Europe/Sofia',
                }).format(new Date(row.createdAt))}
              </time>
            ),
          },
          { title: t('actor'), cell: (row) => row.actor },
          { title: t('target'), cell: (row) => row.target },
          {
            title: t('change'),
            cell: (row) => (
              <>
                {t(`role_${row.previousRole}`)} → {t(`role_${row.nextRole}`)}
              </>
            ),
          },
        ]}
      />
    </>
  );
}
