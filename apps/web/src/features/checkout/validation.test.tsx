/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { checkoutInputSchema } from '@magic/contracts';
import { checkoutInput } from '../../../../../test/fixtures/checkout';
import { checkoutErrors } from './store/checkout-validation';
import { CheckoutForm } from './components/checkout-form';
import { LanguageProvider } from '../../shared/i18n/language-provider';
const fields = {
  name: '',
  email: '',
  phone: '',
  cityId: 0,
  kind: 'office' as const,
  officeCode: '',
  street: '',
  number: '',
  details: '',
};
beforeEach(() => {
  document.cookie = 'magic_locale=bg';
});
test.each(['0876231039', '+359876231039', '359876231039'])(
  'normalizes Bulgarian phone %s on the server contract',
  (phone) => {
    expect(
      checkoutInputSchema.parse({ ...checkoutInput, contact: { ...checkoutInput.contact, phone } })
        .contact.phone,
    ).toBe('+359876231039');
  },
);
test.each(['087623103', '08762310399', '+3598762310399', 'letters'])(
  'rejects malformed phone %s',
  (phone) => {
    expect(
      checkoutInputSchema.safeParse({
        ...checkoutInput,
        contact: { ...checkoutInput.contact, phone },
      }).success,
    ).toBe(false);
  },
);
test('field errors explain invalid contact and delivery without losing entered values', () => {
  expect(checkoutErrors(checkoutInput)).toEqual({});
  const errors = checkoutErrors({
    ...checkoutInput,
    contact: { name: '', email: 'bad', phone: '1' },
    delivery: { kind: 'office', cityId: 0, officeCode: '' },
  });
  expect(errors).toMatchObject({
    name: 'invalidName',
    email: 'invalidEmail',
    phone: 'invalidPhone',
    cityId: 'invalidCity',
    officeCode: 'invalidOffice',
  });
  const change = jest.fn();
  const { rerender } = render(
    <CheckoutForm
      fields={fields}
      change={change}
      cities={[]}
      offices={[]}
      disabled={false}
      errors={errors}
    />,
    { wrapper: LanguageProvider },
  );
  expect(screen.getByLabelText('Начин на доставка')).toBeDisabled();
  expect(screen.getByRole('combobox', { name: 'Офис на Еконт' })).toBeDisabled();
  fireEvent.blur(screen.getByLabelText('Телефон'));
  expect(screen.getByRole('alert')).toHaveTextContent('0876231039');
  expect(screen.getByLabelText('Телефон')).toHaveAttribute('maxlength', '13');
  rerender(
    <CheckoutForm
      fields={fields}
      change={change}
      cities={[]}
      offices={[]}
      disabled={false}
      errors={errors}
      submitted
    />,
  );
  expect(screen.getAllByRole('alert')).toHaveLength(5);
  const addressErrors = checkoutErrors({
    ...checkoutInput,
    delivery: { kind: 'address', cityId: 1, street: '', number: '', details: '' },
  });
  rerender(
    <CheckoutForm
      fields={{ ...fields, kind: 'address' }}
      change={change}
      cities={[]}
      offices={[]}
      disabled={false}
      errors={addressErrors}
      submitted
    />,
  );
  expect(screen.getByText('Въведи улица.')).toBeVisible();
  expect(screen.getByText('Въведи номер.')).toBeVisible();
});

test('disabled checkout form cannot change delivery before readiness', () => {
  render(<CheckoutForm fields={fields} change={jest.fn()} cities={[]} offices={[]} disabled />, {
    wrapper: LanguageProvider,
  });
  expect(screen.getByLabelText('Име и фамилия')).toBeDisabled();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
