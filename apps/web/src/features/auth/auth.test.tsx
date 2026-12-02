/** @jest-environment jsdom */
import type { Profile } from '@magic/contracts';
import '@testing-library/jest-dom';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { useAuth, AuthProvider, AccountScreen, ActionScreen, createAuthRepository } from './index';
import { useAuthContext } from './hooks/auth-provider';
import { createAuthStore } from './store/auth.store';
const profile = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'a@example.test',
  role: 'customer' as const,
  locale: 'bg' as const,
};
function setup(element = <AccountScreen />, initial: Profile | null = null) {
  const api = {
    profile: jest.fn().mockResolvedValue(initial),
    login: jest.fn().mockResolvedValue({}),
    register: jest.fn().mockResolvedValue({}),
    reset: jest.fn().mockResolvedValue({}),
    resend: jest.fn().mockResolvedValue({}),
    verify: jest.fn().mockResolvedValue({}),
    newPassword: jest.fn().mockResolvedValue({}),
    logout: jest.fn().mockResolvedValue({}),
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(
    <LanguageProvider>
      <QueryClientProvider client={client}>
        <AuthProvider repository={createAuthRepository(api)}>{element}</AuthProvider>
      </QueryClientProvider>
    </LanguageProvider>,
  );
  return { ...view, api, client };
}
function fillCredentials() {
  fireEvent.change(screen.getByLabelText('Имейл'), { target: { value: profile.email } });
  fireEvent.change(screen.getByLabelText(/Парола/), { target: { value: 'long password 123' } });
}
function submit() {
  fireEvent.submit(document.querySelector('form') as HTMLFormElement);
}
test('register/reset/resend flows and mode switches use facade actions without exposing passwords after submit', async () => {
  const { api } = setup();
  expect(screen.getByRole('status')).toHaveTextContent('Зареждане');
  expect(screen.getByLabelText('Имейл')).toBeDisabled();
  expect(screen.getByLabelText(/Парола/)).toBeDisabled();
  await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  expect(screen.getByLabelText('Имейл')).toBeEnabled();
  expect(screen.getByLabelText(/Парола/)).toBeEnabled();
  expect(screen.getAllByRole('button', { name: 'Вход' })).toHaveLength(1);
  expect(
    within(screen.getByRole('navigation')).queryByRole('button', { name: 'Вход' }),
  ).not.toBeInTheDocument();
  fireEvent.click(
    within(screen.getByRole('navigation')).getByRole('button', { name: 'Регистрация' }),
  );
  fillCredentials();
  submit();
  await waitFor(() =>
    expect(api.register).toHaveBeenCalledWith(profile.email, 'long password 123', 'bg'),
  );
  expect(screen.getByLabelText(/Парола/)).toHaveValue('');
  expect(await screen.findByRole('status')).toHaveTextContent('Ако профилът');
  fireEvent.click(
    within(screen.getByRole('navigation')).getByRole('button', { name: 'Забравена парола' }),
  );
  submit();
  await waitFor(() => expect(api.reset).toHaveBeenCalledWith(profile.email, 'bg'));
  expect(await screen.findByRole('status')).toHaveTextContent('Ако има профил');
  fireEvent.click(
    within(screen.getByRole('navigation')).getByRole('button', {
      name: 'Изпрати потвърждение отново',
    }),
  );
  submit();
  await waitFor(() => expect(api.resend).toHaveBeenCalledWith(profile.email, 'bg'));
  fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: 'Вход' }));
  api.login.mockRejectedValueOnce(new Error('Unauthorized'));
  fillCredentials();
  submit();
  expect(await screen.findByRole('alert')).toHaveTextContent('Действието не бе успешно');
});
test('login/logout and changed identities clear private caches; signed-in profile reflects server role', async () => {
  const { api, client } = setup();
  await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  client.setQueryData(['private', 'old'], 'sensitive');
  api.profile.mockResolvedValue(profile);
  fillCredentials();
  submit();
  expect(await screen.findByText(profile.email)).toBeInTheDocument();
  expect(client.getQueryData(['private', 'old'])).toBeUndefined();
  expect(screen.getByText('Клиент')).toBeInTheDocument();
  client.setQueryData(['private', 'new'], 'sensitive');
  api.profile.mockResolvedValue(null);
  fireEvent.click(screen.getByRole('button', { name: 'Изход' }));
  await waitFor(() => expect(screen.queryByText(profile.email)).not.toBeInTheDocument());
  expect(client.getQueryData(['private', 'new'])).toBeUndefined();
  await act(async () => {
    await client.refetchQueries({ queryKey: ['identity'] });
  });
});
test('profile network failure is not silently treated as successful authentication', async () => {
  const { api, client } = setup();
  await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  api.profile.mockRejectedValueOnce(new Error('offline'));
  await act(async () => {
    await client.refetchQueries({ queryKey: ['identity'] });
  });
  expect(await screen.findByRole('alert')).toHaveTextContent('Сесията не може');
});
test.each(['verify', 'reset'] as const)(
  'confirmation flow %s handles invalid links and successful completion',
  async (mode) => {
    const { api } = setup(<ActionScreen mode={mode} token={'a'.repeat(64)} />);
    const method = mode === 'verify' ? api.verify : api.newPassword;
    method.mockRejectedValueOnce(new Error('expired'));
    if (mode === 'reset')
      fireEvent.change(screen.getByLabelText(/Парола/), { target: { value: 'new password 123' } });
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Връзката е невалидна');
    if (mode === 'reset')
      fireEvent.change(screen.getByLabelText(/Парола/), { target: { value: 'new password 123' } });
    submit();
    expect(await screen.findByRole('status')).toHaveTextContent('Готово');
    expect(screen.getByRole('link', { name: 'Вход' })).toHaveAttribute('href', '/account');
  },
);
test('provider is required and session stores are request scoped', () => {
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  expect(() => renderHook(useAuthContext)).toThrow('AuthProvider is required');
  expect(() => renderHook(useAuth)).toThrow('AuthProvider is required');
  error.mockRestore();
  const a = createAuthStore();
  const b = createAuthStore();
  a.getState().setSession('private');
  expect(b.getState().uid).toBeNull();
});

test('role changes clear private caches even for the same identity and remove the administration link', async () => {
  const { api, client } = setup(<AccountScreen />, { ...profile, role: 'admin' });
  expect(await screen.findByRole('link', { name: 'Администрация' })).toHaveAttribute(
    'href',
    '/admin',
  );
  client.setQueryData(['admin', 'private'], 'sensitive');
  client.setQueryDefaults(['store-settings'], { gcTime: Infinity });
  client.setQueryData(['store-settings'], { contactEmail: null });
  api.profile.mockResolvedValue(profile);
  await act(async () => {
    await client.refetchQueries({ queryKey: ['identity'] });
  });
  await waitFor(() =>
    expect(screen.queryByRole('link', { name: 'Администрация' })).not.toBeInTheDocument(),
  );
  expect(client.getQueryData(['admin', 'private'])).toBeUndefined();
  expect(client.getQueryData(['store-settings'])).toEqual({ contactEmail: null });
});

test('preview uses native login/reset and hides public registration', async () => {
  const { api } = setup(<AccountScreen preview />);
  await waitFor(() => expect(screen.getByLabelText('Имейл')).toBeEnabled());
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('предварителен преглед');
  expect(screen.queryByRole('button', { name: 'Регистрация' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Изпрати потвърждение отново' }),
  ).not.toBeInTheDocument();
  fillCredentials();
  submit();
  await waitFor(() => expect(api.login).toHaveBeenCalledWith(profile.email, 'long password 123'));
  fireEvent.click(screen.getByRole('button', { name: 'Забравена парола' }));
  submit();
  await waitFor(() => expect(api.reset).toHaveBeenCalledWith(profile.email, 'bg'));
});
