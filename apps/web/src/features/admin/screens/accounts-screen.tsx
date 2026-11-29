import { useTranslation } from 'react-i18next';
import { Button } from '@magic/ui';
import { useAdminData } from '../hooks/use-admin-data';
import { RoleEditor } from '../components/role-editor';
import { AdminFeedback } from '../components/admin-feedback';

export function AccountsScreen() {
  const { t } = useTranslation('admin');
  const state = useAdminData('accounts');
  return (
    <>
      <p>{t('accountsHelp')}</p>
      <label className="search">
        {t('searchEmail')}
        <input
          type="search"
          maxLength={100}
          value={state.search}
          onChange={(event) => state.filter(event.target.value)}
        />
      </label>
      {state.change.isError && <p role="alert">{t('roleError')}</p>}
      {state.change.isSuccess && <p role="status">{t('saved')}</p>}
      {state.accounts.isPending || state.accounts.isError ? (
        <AdminFeedback
          loading={state.accounts.isPending}
          retry={() => void state.accounts.refetch()}
        />
      ) : (
        <>
          {state.accounts.data.items.length === 0 ? (
            <p>{t('empty')}</p>
          ) : (
            <div className="admin-table-scroll">
              <table>
                <caption>{t('accounts')}</caption>
                <thead>
                  <tr>
                    <th>{t('email')}</th>
                    <th>{t('status')}</th>
                    <th>{t('role')}</th>
                  </tr>
                </thead>
                <tbody>
                  {state.accounts.data.items.map((account) => (
                    <tr key={account.id}>
                      <td>{account.email}</td>
                      <td>
                        {t(
                          account.disabled
                            ? 'disabled'
                            : account.verified
                              ? 'verified'
                              : 'unverified',
                        )}
                      </td>
                      <td>
                        <RoleEditor
                          key={`${account.id}:${account.role}`}
                          account={account}
                          pending={state.change.isPending}
                          change={state.change.mutate}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <nav className="admin-pagination" aria-label={t('pagination')}>
            <Button disabled={state.page === 1} onClick={() => state.setPage(state.page - 1)}>
              {t('previous')}
            </Button>
            <span>{t('page', { page: state.page })}</span>
            <Button
              disabled={state.page * 20 >= state.accounts.data.total}
              onClick={() => state.setPage(state.page + 1)}
            >
              {t('next')}
            </Button>
          </nav>
        </>
      )}
    </>
  );
}
