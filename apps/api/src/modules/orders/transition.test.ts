import { transition, OrderTransitionError } from './domain/transition';
import { orderCommandSchema } from '@magic/contracts';
import { orderRow, checkoutKey } from '../../../../../test/fixtures/checkout';
const command = (action: string, extra = {}) =>
  orderCommandSchema.parse({ key: checkoutKey, revision: 0, note: 'checked', action, ...extra });
test('order transitions enforce the lifecycle, payment, inventory and shipment prerequisites', () => {
  const now = new Date();
  const apply = (action: string, row = {}, extra = {}) =>
    transition({ ...orderRow, ...row }, command(action, extra), now);
  expect(apply('confirm').status).toBe('confirmed');
  expect(apply('prepare', { status: 'confirmed' }).status).toBe('preparing');
  expect(apply('ship', { status: 'preparing', shipmentStatus: 'ready' }).status).toBe('shipped');
  expect(apply('deliver', { status: 'shipped' }).status).toBe('delivered');
  expect(apply('cancel').status).toBe('cancelled');
  expect(apply('return', { status: 'delivered' }, { restock: true }).status).toBe('returned');
  expect(apply('paid', { status: 'delivered' }).paymentStatus).toBe('paid');
  expect(apply('refund', { status: 'returned', paymentStatus: 'paid' }).paymentStatus).toBe(
    'refunded',
  );
  expect(apply('label', { status: 'confirmed' }).shipmentStatus).toBe('uncertain');
  expect(
    apply(
      'reconcile',
      { status: 'confirmed', shipmentStatus: 'uncertain' },
      { shipmentNumber: '123456' },
    ).status,
  ).toBe('confirmed');
  expect(
    apply('clear_label', { status: 'confirmed', shipmentStatus: 'uncertain' }).shipmentStatus,
  ).toBe('unprepared');
  expect(apply('track', { status: 'shipped', shipmentStatus: 'ready' }).shipmentStatus).toBe(
    'ready',
  );
  const invalid: [string, object?, object?][] = [
    ['clear_label', { status: 'confirmed' }],
    ['confirm', { revision: 1 }],
    ['confirm', { status: 'confirmed' }],
    ['confirm', { expiresAt: new Date(0) }],
    ['confirm', {}, { restock: true }],
    ['confirm', {}, { shipmentNumber: '123456' }],
    ['cancel', { shipmentStatus: 'ready' }],
    ['ship', { status: 'preparing' }],
    ['label', { status: 'confirmed', shipmentStatus: 'uncertain' }],
    ['reconcile', { status: 'confirmed' }, { shipmentNumber: '123456' }],
    ['reconcile', { status: 'confirmed', shipmentStatus: 'uncertain' }],
    ['track', { status: 'shipped' }],
    ['paid', { status: 'delivered', paymentStatus: 'paid' }],
    ['refund', { status: 'returned' }],
  ];
  for (const [action, row, extra] of invalid)
    expect(() => apply(action, row, extra)).toThrow(OrderTransitionError);
});
