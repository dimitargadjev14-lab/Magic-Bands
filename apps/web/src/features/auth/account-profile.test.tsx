/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { AccountProfile } from './components/account-profile';

test.each(['customer', 'admin', 'superadmin'] as const)(
  'account navigation reflects %s permissions and delegates logout',
  (role) => {
    const logout = jest.fn();
    render(
      <LanguageProvider initialLocale="en">
        <AccountProfile
          profile={{
            id: '00000000-0000-4000-8000-000000000001',
            email: 'member@example.test',
            role,
            locale: 'en',
          }}
          pending={false}
          onLogout={logout}
        />
      </LanguageProvider>,
    );
    expect(screen.getByText('member@example.test')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Orders' })).toHaveAttribute('href', '/account/orders');
    if (role === 'customer')
      expect(screen.queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument();
    else
      expect(screen.getByRole('link', { name: 'Administration' })).toHaveAttribute(
        'href',
        '/admin',
      );
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(logout).toHaveBeenCalledTimes(1);
  },
);

test('Bulgarian account keeps the navigation available while logout is pending', () => {
  const logout = jest.fn();
  render(
    <LanguageProvider>
      <AccountProfile
        profile={{
          id: '00000000-0000-4000-8000-000000000001',
          email: 'member@example.test',
          role: 'superadmin',
          locale: 'bg',
        }}
        pending={true}
        onLogout={logout}
      />
    </LanguageProvider>,
  );
  expect(screen.getByText('Суперадминистратор')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Към колекцията' })).toHaveAttribute('href', '/#catalog');
  fireEvent.click(screen.getByRole('button', { name: 'Изход' }));
  expect(logout).not.toHaveBeenCalled();
});
