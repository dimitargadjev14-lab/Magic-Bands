import { createStore } from 'zustand/vanilla';
import type { CheckoutInput } from '@magic/contracts';
export type CheckoutFields = {
  name: string;
  email: string;
  phone: string;
  cityId: number;
  kind: 'office' | 'address';
  officeCode: string;
  street: string;
  number: string;
  details: string;
};
export function createCheckoutStore() {
  return createStore<{ fields: CheckoutFields; change: (patch: Partial<CheckoutFields>) => void }>(
    (set) => ({
      fields: {
        name: '',
        email: '',
        phone: '',
        cityId: 0,
        kind: 'office',
        officeCode: '',
        street: '',
        number: '',
        details: '',
      },
      change: (patch) => set((state) => ({ fields: { ...state.fields, ...patch } })),
    }),
  );
}
export function checkoutInput(
  fields: CheckoutFields,
  cart: CheckoutInput['cart'],
  locale: CheckoutInput['locale'],
): CheckoutInput {
  return {
    cart,
    locale,
    contact: { name: fields.name, email: fields.email, phone: fields.phone },
    delivery:
      fields.kind === 'office'
        ? { kind: 'office', cityId: fields.cityId, officeCode: fields.officeCode }
        : {
            kind: 'address',
            cityId: fields.cityId,
            street: fields.street,
            number: fields.number,
            details: fields.details,
          },
  };
}
