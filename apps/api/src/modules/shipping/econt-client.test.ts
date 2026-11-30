import { z } from 'zod';
import { EcontClient } from './infrastructure/econt-client';
import { econtConfig } from './infrastructure/econt-config';

afterEach(() => jest.restoreAllMocks());

test('read requests use fixed HTTPS endpoints, bounded timeout and no credential-bearing redirects', async () => {
  const request = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify({ cities: [{ id: 41 }] })));
  const client = new EcontClient(econtConfig({}));
  const schema = z.object({ cities: z.array(z.object({ id: z.number() })) });
  await expect(
    client.read('Nomenclatures/NomenclaturesService.getCities', { countryCode: 'BGR' }, schema),
  ).resolves.toEqual({ cities: [{ id: 41 }] });
  expect(request).toHaveBeenCalledWith(
    'https://demo.econt.com/ee/services/Nomenclatures/NomenclaturesService.getCities.json',
    expect.objectContaining({
      method: 'POST',
      redirect: 'error',
      signal: expect.any(AbortSignal),
      body: '{"countryCode":"BGR"}',
      headers: expect.objectContaining({
        Authorization: `Basic ${Buffer.from('iasp-dev:1Asp-dev').toString('base64')}`,
      }),
    }),
  );
});

test('calculation cannot create a waybill and validates the returned data', async () => {
  const request = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(
      new Response(JSON.stringify({ label: { totalPrice: 5.64, currency: 'EUR' } })),
    );
  const schema = z.object({
    label: z.object({ totalPrice: z.number(), currency: z.literal('EUR') }),
  });
  await expect(
    new EcontClient(econtConfig({})).calculate({ weight: 0.1 }, schema),
  ).resolves.toEqual({
    label: { totalPrice: 5.64, currency: 'EUR' },
  });
  expect(request).toHaveBeenCalledWith(
    'https://demo.econt.com/ee/services/Shipments/LabelService.createLabel.json',
    expect.objectContaining({ body: '{"label":{"weight":0.1},"mode":"calculate"}' }),
  );
});

test('HTTP, timeout, malformed JSON and invalid provider data return only a safe retryable error', async () => {
  const request = jest.spyOn(globalThis, 'fetch');
  const client = new EcontClient(econtConfig({}));
  for (const response of [
    new Response('private information', { status: 401 }),
    new Response('not json'),
    new Response('{"currency":"BGN"}'),
  ]) {
    request.mockResolvedValueOnce(response);
    await expect(client.calculate({}, z.object({ currency: z.literal('EUR') }))).rejects.toThrow(
      'SHIPPING_UNAVAILABLE',
    );
  }
  request.mockRejectedValueOnce(new Error('timeout with sensitive provider data'));
  await expect(client.calculate({}, z.object({}))).rejects.toThrow('SHIPPING_UNAVAILABLE');
});

test('explicit shipment creation sends create mode once and validates the shipment number', async () => {
  const request = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify({ label: { shipmentNumber: '123456' } })));
  const result = await new EcontClient(econtConfig({})).create(
    { orderNumber: 'order-id' },
    z.object({ label: z.object({ shipmentNumber: z.string() }) }),
  );
  expect(result.label.shipmentNumber).toBe('123456');
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith(
    expect.stringContaining('LabelService.createLabel'),
    expect.objectContaining({ body: '{"label":{"orderNumber":"order-id"},"mode":"create"}' }),
  );
});

test('cancel sends the shipment number to the official deleteLabels endpoint', async () => {
  const request = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue({ ok: true, json: async () => ({ ok: true }) } as Response);
  await new EcontClient(econtConfig({})).cancel('123456', z.object({ ok: z.boolean() }));
  expect(request).toHaveBeenCalledWith(
    expect.stringContaining('Shipments/LabelService.deleteLabels.json'),
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ shipmentNumbers: ['123456'] }),
    }),
  );
});
