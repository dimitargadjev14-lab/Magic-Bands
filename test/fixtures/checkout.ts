import type { CheckoutInput, CheckoutQuote } from '../../packages/contracts/src';
import { quoteCart } from '../../apps/api/src/modules/cart/domain/quote-cart';
import { tokenDigest } from '../../apps/api/src/modules/identity/application/session-token';
import { managedProduct, productId } from './product';
export const checkoutKey = '11111111-1111-4111-8111-111111111111';
export const checkoutId = '22222222-2222-4222-8222-222222222222';
export const orderId = '33333333-3333-4333-8333-333333333333';
export const checkoutInput: CheckoutInput = {
  cart: { items: [{ productId, sku: 'TEST-20', quantity: 1 }] },
  contact: { name: 'Test Buyer', email: 'checkout@example.test', phone: '0888123456' },
  delivery: { kind: 'office', cityId: 41, officeCode: '1171' },
  locale: 'bg',
};
export const checkoutQuote: CheckoutQuote = {
  ...quoteCart(checkoutInput.cart.items, [managedProduct]),
  id: checkoutId,
  expiresAt: new Date(Date.now() + 600000).toISOString(),
  mode: 'demo',
  shippingCents: 300,
  totalCents: 450,
  weightGrams: 100,
};
export const orderRow = {
  number: 1,
  id: orderId,
  quoteId: checkoutId,
  accessHash: tokenDigest(checkoutKey),
  customerId: null,
  input: checkoutInput,
  quote: checkoutQuote,
  reserved: [{ sku: 'TEST-20', productId, quantity: 1 }],
  status: 'pending',
  paymentStatus: 'unpaid',
  shipmentStatus: 'unprepared',
  revision: 0,
  shipmentNumber: null,
  tracking: null,
  createdAt: new Date(),
  expiresAt: new Date(Date.now() + 86400000),
};
