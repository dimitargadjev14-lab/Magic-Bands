import { orderShipping } from './infrastructure/order-shipping';
import { EcontClient } from '../shipping/infrastructure/econt-client';
import { orderRow } from '../../../../../test/fixtures/checkout';
import { orderReceipt } from '../checkout/infrastructure/order.mapper';
const order = {
  receipt: orderReceipt(orderRow),
  input: orderRow.input,
  revision: 0,
  shipmentNumber: null,
  tracking: null,
  history: [],
};
afterEach(() => jest.restoreAllMocks());
test('builds recipient-paid COD labels with the original quote, office/address and order reference', async () => {
  process.env.ECONT_MODE = 'demo';
  process.env.APP_ENV = 'test';
  const create = jest
    .spyOn(EcontClient.prototype, 'create')
    .mockResolvedValue({ label: { shipmentNumber: '123456' } });
  expect(await orderShipping(order).create()).toBe('123456');
  expect(create).toHaveBeenLastCalledWith(
    expect.objectContaining({
      orderNumber: order.receipt.publicNumber,
      receiverOfficeCode: '1171',
      weight: 0.1,
      services: expect.objectContaining({ cdAmount: 1.5 }),
    }),
    expect.anything(),
  );
  await orderShipping({
    ...order,
    input: {
      ...order.input,
      delivery: { kind: 'address', cityId: 41, street: 'Test', number: '1', details: '' },
    },
  }).create();
  expect(create).toHaveBeenLastCalledWith(
    expect.objectContaining({ receiverAddress: expect.objectContaining({ street: 'Test' }) }),
    expect.anything(),
  );
  expect(() =>
    orderShipping({ ...order, receipt: { ...order.receipt, mode: 'production' } }),
  ).toThrow('SHIPMENT_MODE_MISMATCH');
});

test('accepts a created label when optional delivery statuses are null but requires a valid number', async () => {
  process.env.ECONT_MODE = 'demo';
  process.env.APP_ENV = 'test';
  jest.spyOn(EcontClient.prototype, 'create').mockImplementation(async (_label, schema) =>
    schema.parse({
      label: {
        shipmentNumber: '1051604519503',
        shortDeliveryStatus: null,
        shortDeliveryStatusEn: null,
      },
    }),
  );
  expect(await orderShipping(order).create()).toBe('1051604519503');
  jest
    .spyOn(EcontClient.prototype, 'create')
    .mockImplementation(async (_label, schema) =>
      schema.parse({ label: { shipmentNumber: null } }),
    );
  await expect(orderShipping(order).create()).rejects.toThrow();
});

test('cancellation requires a matching carrier result without an error', async () => {
  process.env.ECONT_MODE = 'demo';
  process.env.APP_ENV = 'test';
  const cancel = jest
    .spyOn(EcontClient.prototype, 'cancel')
    .mockResolvedValue({ results: [{ shipmentNum: '123456' }] });
  await orderShipping(order).cancel('123456');
  expect(cancel).toHaveBeenCalledWith('123456', expect.anything());
  cancel.mockResolvedValue({ results: [{ shipmentNum: '123456', error: null }] });
  await orderShipping(order).cancel('123456');
  for (const results of [
    [],
    [{ shipmentNum: 'other' }],
    [{ shipmentNum: '123456', error: { message: 'Already shipped' } }],
  ]) {
    cancel.mockResolvedValue({ results });
    await expect(orderShipping(order).cancel('123456')).rejects.toThrow(
      'SHIPMENT_CANCEL_UNCONFIRMED',
    );
  }
});
