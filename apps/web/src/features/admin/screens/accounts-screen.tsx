import { useTranslation } from 'react-i18next';
import { Toast } from '../../../shared/feedback/toast';
import { DataGrid } from '../../../shared/data-grid/data-grid';
import { useDataGrid } from '../../../shared/data-grid/use-data-grid';
import { useAdminData } from '../hooks/use-admin-data';
import { RoleEditor } from '../components/role-editor';
export function AccountsScreen() {
  const { t } = useTranslation('admin');
  const { t: common } = useTranslation('common');
  const state = useAdminData('accounts');
  const grid = useDataGrid('accounts');
  return (
    <>
      <p>{t('accountsHelp')}</p>
      {state.change.isError && <Toast error>{t('roleError')}</Toast>}
      {state.change.isSuccess && <Toast>{t('saved')}</Toast>}
      <DataGrid
        sortBy="Email"
        title={t('accounts')}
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
          { title: t('email'), cell: (account) => account.email },
          {
            title: t('status'),
            cell: (account) => (
              <span className="status-badge">
                {t(account.disabled ? 'disabled' : account.verified ? 'verified' : 'unverified')}
              </span>
            ),
          },
          {
            title: t('role'),
            cell: (account) => (
              <RoleEditor
                key={`${account.id}:${account.role}`}
                account={account}
                pending={state.change.isPending}
                change={state.change.mutate}
              />
            ),
          },
        ]}
      />
    </>
  );
}
