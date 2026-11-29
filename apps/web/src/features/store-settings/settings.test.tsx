/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { createSettingsClient } from '../../shared/api/settings-client';
import { AdminRequestError } from '../../shared/api/admin-client';
import { ContactLink, SettingsScreen } from './index';
jest.mock('../../shared/api/settings-client', () => ({ createSettingsClient: jest.fn() }));
const api = { read: jest.fn(), save: jest.fn() };
beforeEach(() => {
  api.read.mockReset().mockResolvedValue({ contactEmail: null });
  api.save.mockReset().mockImplementation(async (settings) => settings);
  jest.mocked(createSettingsClient).mockReturnValue(api);
});
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <LanguageProvider>
      <QueryClientProvider client={client}>
        <SettingsScreen />
        <ContactLink />
      </QueryClientProvider>
    </LanguageProvider>,
  );
  return client;
}
test('settings load/retry, save and clear email update shared public footer without reloading', async () => {
  api.read.mockRejectedValueOnce(new Error('offline'));
  setup();
  expect(screen.getByRole('status')).toHaveTextContent('Зареждане');
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  const field = await screen.findByLabelText('Публичен имейл за контакт');
  expect(field).toHaveValue('');
  fireEvent.change(field, { target: { value: 'help@example.test' } });
  fireEvent.submit(field.closest('form') as HTMLFormElement);
  expect(await screen.findByRole('link')).toHaveAttribute('href', 'mailto:help@example.test');
  expect(screen.getByRole('status')).toHaveTextContent('Промяната е запазена.');
  expect(api.save).toHaveBeenCalledWith({ contactEmail: 'help@example.test' }, expect.anything());
  fireEvent.change(field, { target: { value: '' } });
  fireEvent.submit(field.closest('form') as HTMLFormElement);
  await waitFor(() => expect(screen.queryByRole('link')).not.toBeInTheDocument());
});
test('existing email initializes editor and failed refetch hides stale public link', async () => {
  api.read.mockResolvedValue({ contactEmail: 'help@example.test' });
  const client = setup();
  expect(await screen.findByLabelText('Публичен имейл за контакт')).toHaveValue(
    'help@example.test',
  );
  api.read.mockRejectedValue(new Error('offline'));
  await act(async () => {
    await client.invalidateQueries({ queryKey: ['store-settings'] });
  });
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
test.each([
  new Error('offline'),
  new AdminRequestError(409),
  new AdminRequestError(401),
  new AdminRequestError(403),
])(
  'settings save failures preserve input and invalidate expired permissions: %j',
  async (error) => {
    api.save.mockRejectedValue(error);
    const client = setup();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const field = await screen.findByLabelText('Публичен имейл за контакт');
    fireEvent.change(field, { target: { value: 'help@example.test' } });
    fireEvent.submit(field.closest('form') as HTMLFormElement);
    expect(await screen.findByRole('alert')).toHaveTextContent('Настройката не е запазена.');
    expect(field).toHaveValue('help@example.test');
    if (error instanceof AdminRequestError && [401, 403].includes(error.status))
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['identity'] });
    else expect(invalidate).not.toHaveBeenCalled();
  },
);
