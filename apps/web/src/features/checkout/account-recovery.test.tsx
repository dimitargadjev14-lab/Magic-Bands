/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { useAuth } from '../auth';
import { CheckoutSignIn } from './components/checkout-sign-in';
import { GuestOrderClaim } from './index';
import { createCheckoutClient } from '../../shared/api/checkout-client';
import { checkoutKey, checkoutId } from '../../../../../test/fixtures/checkout';
jest.mock('../auth', () => ({ useAuth: jest.fn() }));
jest.mock('../../shared/api/checkout-client', () => ({ createCheckoutClient: jest.fn() }));
const submit = jest.fn();
const claim = jest.fn();
function wrapper({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } })}>
        {children}
      </QueryClientProvider>
    </LanguageProvider>
  );
}
beforeEach(() => {
  jest.restoreAllMocks();
  sessionStorage.clear();
  submit.mockReset();
  claim.mockReset();
  jest.mocked(useAuth).mockReturnValue({ profile: { id: checkoutKey }, submit } as never);
  jest.mocked(createCheckoutClient).mockReturnValue({ claim } as never);
});
test('inline login clears password, shows errors and successful manual continuation', () => {
  const { rerender } = render(<CheckoutSignIn />, { wrapper });
  fireEvent.change(screen.getByLabelText('Имейл'), { target: { value: 'buyer@example.test' } });
  fireEvent.change(screen.getByLabelText(/Парола/), { target: { value: 'long password 123' } });
  fireEvent.submit(
    screen.getByRole('button', { name: 'Влез отново' }).closest('form') as HTMLFormElement,
  );
  expect(submit).toHaveBeenCalledWith({
    kind: 'login',
    email: 'buyer@example.test',
    password: 'long password 123',
  });
  expect(screen.getByLabelText(/Парола/)).toHaveValue('');
  jest.mocked(useAuth).mockReturnValue({ submit, error: new Error(), pending: true } as never);
  rerender(<CheckoutSignIn />);
  expect(screen.getByRole('button')).toBeDisabled();
  expect(screen.getAllByRole('alert')).toHaveLength(2);
  jest.mocked(useAuth).mockReturnValue({ submit, result: 'login' } as never);
  rerender(<CheckoutSignIn />);
  expect(screen.getByRole('status')).toHaveTextContent('Входът е успешен');
});
test('guest claim is explicit, handles failure and retries; no claim without a signed-in profile or key', async () => {
  const { rerender } = render(<GuestOrderClaim />, { wrapper });
  expect(screen.queryByRole('button')).toBeNull();
  sessionStorage.setItem(
    'magic-checkout-guest',
    JSON.stringify({ key: checkoutKey, quoteId: checkoutId, completed: true }),
  );
  rerender(<GuestOrderClaim key="loaded" />);
  const button = await screen.findByRole('button');
  claim.mockRejectedValueOnce(new Error('denied')).mockResolvedValueOnce({});
  fireEvent.click(button);
  expect(await screen.findByRole('alert')).toHaveTextContent('Не можем да свържем');
  fireEvent.click(button);
  await waitFor(() => expect(button).toBeDisabled());
  expect(await screen.findByRole('status')).toHaveTextContent('Поръчката е добавена');
  expect(claim).toHaveBeenCalledWith(checkoutKey);
  jest.mocked(useAuth).mockReturnValue({ profile: null } as never);
  rerender(<GuestOrderClaim />);
  expect(screen.queryByRole('button')).toBeNull();
});
test('unavailable session storage does not expose a claim action', () => {
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  render(<GuestOrderClaim />, { wrapper });
  expect(screen.queryByRole('button')).toBeNull();
});
