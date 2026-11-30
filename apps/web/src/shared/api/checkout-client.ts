import {
  checkoutQuoteSchema,
  orderReceiptSchema,
  shippingCitySchema,
  shippingOfficeSchema,
} from '@magic/contracts';
import type { CheckoutInput, PlaceOrder } from '@magic/contracts';
export function createCheckoutClient() {
  async function request(path: string, body?: unknown) {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? '/api'}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`CHECKOUT_${response.status}`);
    return response.json();
  }
  return {
    cities: async () => shippingCitySchema.array().parse(await request('/shipping/cities')),
    offices: async (id: number) =>
      shippingOfficeSchema.array().parse(await request(`/shipping/cities/${id}/offices`)),
    quote: async (input: CheckoutInput) =>
      checkoutQuoteSchema.parse(await request('/checkout/quote', input)),
    place: async (input: PlaceOrder) =>
      orderReceiptSchema.parse(await request('/checkout/orders', input)),
    receipt: async (key: string) =>
      orderReceiptSchema.parse(await request('/checkout/receipt', { key })),
    cancel: async (key: string) =>
      orderReceiptSchema.parse(await request('/checkout/cancel', { key })),
    claim: async (key: string) =>
      orderReceiptSchema.parse(await request('/checkout/claim', { key })),
  };
}
