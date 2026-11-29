import { createOrdersClient } from './orders-client';
import { orderRow, checkoutKey } from '../../../../../test/fixtures/checkout';
import { orderReceipt } from '../../../../api/src/modules/checkout/infrastructure/order.mapper';
import { gridQuerySchema, orderCommandSchema } from '@magic/contracts';
const receipt = orderReceipt(orderRow);
const detail = {
  receipt,
  input: orderRow.input,
  revision: 0,
  shipmentNumber: null,
  tracking: null,
  history: [],
};
afterEach(() => {
  jest.restoreAllMocks();
  delete process.env.NEXT_PUBLIC_API_URL;
});
test('order transports validate responses, send credentials and route private/admin reads and writes', async () => {
  const fetcher = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ items: [receipt], total: 1, page: 1 }),
  } as Response);
  const signal = new AbortController().signal;
  await createOrdersClient(false).list(gridQuerySchema.parse({}), signal);
  expect(fetcher).toHaveBeenCalledWith(
    expect.stringContaining('/orders?'),
    expect.objectContaining({ credentials: 'include', signal, method: 'GET' }),
  );
  process.env.NEXT_PUBLIC_API_URL = 'https://api.test';
  fetcher.mockResolvedValue({ ok: true, json: async () => detail } as Response);
  const admin = createOrdersClient(true);
  await admin.detail(receipt.id, signal);
  expect(fetcher).toHaveBeenLastCalledWith(
    `https://api.test/admin/orders/${receipt.id}`,
    expect.anything(),
  );
  const command = orderCommandSchema.parse({
    key: checkoutKey,
    revision: 0,
    action: 'confirm',
    note: 'Checked',
  });
  await admin.change(receipt.id, command);
  expect(fetcher).toHaveBeenLastCalledWith(
    expect.anything(),
    expect.objectContaining({ method: 'POST', body: JSON.stringify(command) }),
  );
  fetcher.mockResolvedValue({ ok: false, status: 403 } as Response);
  await expect(admin.detail(receipt.id)).rejects.toThrow('ORDERS_403');
  fetcher.mockResolvedValue({ ok: true, json: async () => ({}) } as Response);
  await expect(admin.detail(receipt.id)).rejects.toThrow();
});
