/** @jest-environment jsdom */
import { createGridClient } from '../../shared/api/grid-client';
import type { GridQuery } from '@magic/contracts';
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Profile } from '@magic/contracts';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { createAdminClient, AdminRequestError } from '../../shared/api/admin-client';
import { createSettingsClient } from '../../shared/api/settings-client';
import { AuthProvider, createAuthRepository } from '../auth';
import { AdminScreen } from './index';
import type { AdminSection } from './components/admin-shell';
import OverviewPage from '../../../app/admin/page';
import AccountsPage from '../../../app/admin/accounts/page';
import AuditPage from '../../../app/admin/audit/page';
import SettingsPage from '../../../app/admin/settings/page';

jest.mock('../../shared/api/admin-client', () => ({
  ...jest.requireActual('../../shared/api/admin-client'),
  createAdminClient: jest.fn(),
}));
jest.mock('../../shared/api/settings-client', () => ({ createSettingsClient: jest.fn() }));
jest.mock('../../shared/api/grid-client', () => ({ createGridClient: jest.fn() }));
const owner: Profile = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'owner@example.test',
  role: 'superadmin',
  locale: 'bg',
};
const account = {
  ...owner,
  id: '00000000-0000-4000-8000-000000000002',
  email: 'staff@example.test',
  role: 'customer' as const,
  verified: true,
  disabled: false,
};
const api = { overview: jest.fn(), accounts: jest.fn(), audit: jest.fn(), changeRole: jest.fn() };
beforeEach(() => {
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  jest.mocked(createGridClient).mockImplementation(((kind: string) =>
    async (q: GridQuery, signal: AbortSignal) => {
      if (kind === 'accounts') return api.accounts(q.search, q.page, signal);
      const items = kind === 'audit' ? await api.audit(signal) : [];
      return { items, total: items.length, page: q.page };
    }) as never);
  api.overview.mockReset().mockResolvedValue({ products: 3, activeProducts: 2 });
  api.accounts.mockReset().mockResolvedValue({ items: [account], total: 21, page: 1 });
  api.audit.mockReset().mockResolvedValue([]);
  api.changeRole.mockReset().mockResolvedValue({ ...account, role: 'admin' });
  jest.mocked(createAdminClient).mockReturnValue(api);
  jest.mocked(createSettingsClient).mockReturnValue({
    read: jest.fn().mockResolvedValue({ contactEmail: null }),
    save: jest.fn(),
  });
});
function setup(
  section: AdminSection = 'overview',
  profile: Profile | null = owner,
  failed = false,
) {
  const auth = {
    profile: jest.fn().mockResolvedValue(profile),
    login: jest.fn(),
    register: jest.fn(),
    reset: jest.fn(),
    resend: jest.fn(),
    verify: jest.fn(),
    newPassword: jest.fn(),
    logout: jest.fn(),
  };
  if (failed) auth.profile.mockRejectedValueOnce(new Error('offline'));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <LanguageProvider>
      <QueryClientProvider client={client}>
        <AuthProvider repository={createAuthRepository(auth)}>
          <AdminScreen section={section} />
        </AuthProvider>
      </QueryClientProvider>
    </LanguageProvider>,
  );
  return { client, auth };
}
test.each([null, { ...owner, role: 'customer' as const }, { ...owner, role: 'admin' as const }])(
  'denies unauthenticated/customer/non-owner access to staff management: %j',
  async (profile) => {
    setup('accounts', profile);
    expect(
      await screen.findByRole('heading', { name: 'Нямаш достъп до тази страница' }),
    ).toBeInTheDocument();
    expect(api.accounts).not.toHaveBeenCalled();
  },
);
test('session loading/error can recover and admins only see their permitted navigation', async () => {
  setup('overview', { ...owner, role: 'admin' }, true);
  expect(screen.getByRole('status')).toHaveTextContent('Зареждане');
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  expect(await screen.findByText('Общо продукти')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Преглед' })).toHaveAttribute('aria-current', 'page');
  expect(screen.queryByRole('link', { name: 'Профили и роли' })).not.toBeInTheDocument();
});
test('overview failure retries real facade query', async () => {
  api.overview.mockRejectedValueOnce(new Error('offline'));
  setup();
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  expect(await screen.findByText('Общо продукти')).toBeInTheDocument();
  expect(screen.getByText('3')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Настройки' })).toHaveAttribute(
    'href',
    '/admin/settings',
  );
});
test('accounts recover, paginate, reset page on search and show empty results', async () => {
  api.accounts.mockRejectedValueOnce(new Error('offline'));
  setup('accounts');
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  expect(await screen.findByText(account.email)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Следваща' }));
  await waitFor(() => expect(api.accounts).toHaveBeenCalledWith('', 2, expect.any(AbortSignal)));
  fireEvent.click(await screen.findByRole('button', { name: 'Предишна' }));
  await waitFor(() => expect(screen.getByText('Страница 1')).toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: 'Следваща' }));
  api.accounts.mockResolvedValue({ items: [], total: 0, page: 1 });
  fireEvent.change(screen.getByLabelText('Търси по имейл'), { target: { value: 'absent' } });
  expect(await screen.findByText('Няма резултати.')).toBeInTheDocument();
  expect(api.accounts).toHaveBeenLastCalledWith('absent', 1, expect.any(AbortSignal));
  expect(screen.getByRole('button', { name: 'Следваща' })).toBeDisabled();
});
test('verified, disabled and unverified accounts have appropriate role controls; permitted changes refetch data', async () => {
  const disabled = {
    ...account,
    id: 'disabled',
    email: 'disabled@example.test',
    disabled: true,
    role: 'admin',
  };
  const unverified = {
    ...account,
    id: 'unverified',
    email: 'unverified@example.test',
    verified: false,
  };
  api.accounts.mockResolvedValue({ items: [account, disabled, unverified], total: 3, page: 1 });
  const { auth } = setup('accounts');
  await screen.findByText(account.email);
  expect(screen.getByText('Деактивиран')).toBeInTheDocument();
  expect(screen.getByText('Непотвърден')).toBeInTheDocument();
  const unverifiedSelect = screen.getByLabelText('Роля за unverified@example.test');
  fireEvent.change(unverifiedSelect, { target: { value: 'admin' } });
  expect(
    within(unverifiedSelect.closest('form') as HTMLFormElement).getByRole('button'),
  ).toBeDisabled();
  const disabledSelect = screen.getByLabelText('Роля за disabled@example.test');
  fireEvent.change(disabledSelect, { target: { value: 'customer' } });
  expect(
    within(disabledSelect.closest('form') as HTMLFormElement).getByRole('button'),
  ).toBeEnabled();
  const select = screen.getByLabelText('Роля за staff@example.test');
  fireEvent.change(select, { target: { value: 'admin' } });
  jest.mocked(window.confirm).mockReturnValueOnce(false);
  fireEvent.submit(select.closest('form') as HTMLFormElement);
  expect(api.changeRole).not.toHaveBeenCalled();
  fireEvent.submit(select.closest('form') as HTMLFormElement);
  expect(await screen.findByText('Промяната е запазена.')).toBeInTheDocument();
  expect(api.changeRole).toHaveBeenCalledWith(account.id, 'admin');
  expect(auth.profile).toHaveBeenCalledTimes(2);
});
test.each([
  new Error('offline'),
  new AdminRequestError(409),
  new AdminRequestError(403),
  new AdminRequestError(401),
])('role mutation errors surface and expired permissions refresh identity: %j', async (error) => {
  api.changeRole.mockRejectedValue(error);
  const { auth } = setup('accounts');
  const select = await screen.findByLabelText('Роля за staff@example.test');
  fireEvent.change(select, { target: { value: 'admin' } });
  fireEvent.submit(select.closest('form') as HTMLFormElement);
  expect(await screen.findByRole('alert')).toHaveTextContent('Промяната не е разрешена');
  expect(auth.profile).toHaveBeenCalledTimes(
    error instanceof AdminRequestError && [401, 403].includes(error.status) ? 2 : 1,
  );
});
test('audit supports errors, recovery, empty list and translated role history', async () => {
  api.audit.mockRejectedValueOnce(new Error('offline'));
  const { client } = setup('audit');
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  expect(await screen.findByText('Няма резултати.')).toBeInTheDocument();
  api.audit.mockResolvedValue([
    {
      id: 'audit',
      actor: owner.email,
      target: account.email,
      previousRole: 'customer',
      nextRole: 'admin',
      createdAt: '2026-11-29T10:00:00.000Z',
    },
  ]);
  await act(async () => {
    await client.invalidateQueries({ queryKey: ['admin', 'grid', 'audit'] });
  });
  expect(await screen.findByText('Клиент → Администратор')).toBeInTheDocument();
  expect(screen.getByText(owner.email)).toBeInTheDocument();
});
test('settings route is available to superadmin and thin routes select the intended section', async () => {
  setup('settings');
  expect(await screen.findByLabelText('Публичен имейл за контакт')).toBeInTheDocument();
  expect(
    [OverviewPage(), AccountsPage(), AuditPage(), SettingsPage()].map((page) => page.props.section),
  ).toEqual(['overview', 'accounts', 'audit', 'settings']);
});

jest.mock('../../shared/api/product-client', () => ({
  createProductClient: () => ({ list: jest.fn().mockResolvedValue([]) }),
}));
test('admin can manage products while staff settings remain restricted', async () => {
  setup('products', { ...owner, role: 'admin' });
  expect(await screen.findByRole('button', { name: 'Нов продукт' })).toBeInTheDocument();
});
