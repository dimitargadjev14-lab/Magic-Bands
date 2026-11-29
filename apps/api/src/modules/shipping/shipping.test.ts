import 'reflect-metadata';
import { shippingQuoteSchema, shippingRequestSchema } from '@magic/contracts';
import { productId, managedProduct } from '../../../../../test/fixtures/product';
import { CartStore } from '../cart/application/cart.store';
import { QuoteCartService } from '../cart/application/quote-cart.service';
import { ShippingController } from './api/shipping.controller';
import { ShippingGateway } from './application/shipping.gateway';
import { ShippingService } from './application/shipping.service';
import { EcontShippingGateway } from './infrastructure/econt-shipping.gateway';
import { ShippingModule } from './shipping.module';

const city = { id: 41, name: 'София', nameEn: 'Sofia', postCode: '1000' };
const office = {
  code: '1171',
  name: 'София Стрелбище',
  nameEn: 'Sofia Strelbishte',
  isAPS: false,
  isMPS: false,
  address: {
    city: { id: 41 },
    fullAddress: 'Кестенова гора 21',
    fullAddressEn: 'Kestenova gora 21',
  },
};
const delivery = { kind: 'office' as const, cityId: 41, officeCode: '1171' };
const item = { productId, sku: 'TEST-20', quantity: 2 };
const rate = { label: { totalPrice: 5.64, receiverDueAmount: 5.64, currency: 'EUR' } };
const response = (value: unknown) => new Response(JSON.stringify(value));
afterEach(() => jest.restoreAllMocks());

test('shipping facade uses authoritative cart prices, counts packed items and rejects unavailable cart', async () => {
  class Gateway extends ShippingGateway {
    cities = jest.fn().mockResolvedValue([city]);
    offices = jest.fn().mockResolvedValue([]);
    calculate = jest.fn().mockResolvedValue({ mode: 'demo', shippingCents: 564 });
  }
  class Store extends CartStore {
    products = jest.fn().mockResolvedValue([managedProduct]);
  }
  const gateway = new Gateway();
  const service = new ShippingService(gateway, new QuoteCartService(new Store()));
  const controller = new ShippingController(service);
  await expect(controller.cities()).resolves.toEqual([city]);
  await expect(controller.offices(41)).resolves.toEqual([]);
  expect(gateway.offices).toHaveBeenCalledWith(41);
  expect(() => controller.offices(0)).toThrow('INVALID_CITY');
  const result = await controller.quote({ cart: { items: [item] }, delivery });
  expect(shippingQuoteSchema.parse(result)).toEqual({
    mode: 'demo',
    currency: 'EUR',
    subtotalCents: 300,
    shippingCents: 564,
    totalCents: 864,
    weightGrams: 200,
  });
  expect(gateway.calculate).toHaveBeenCalledWith(delivery, 200, 300);
  expect(() => controller.quote({ cart: { items: [item] }, delivery, shippingCents: 1 })).toThrow(
    'INVALID_SHIPPING_REQUEST',
  );
  expect(
    shippingRequestSchema.safeParse({ cart: { items: [{ ...item, unitCents: 1 }] }, delivery })
      .success,
  ).toBe(false);
  await expect(controller.quote({ cart: { items: [] }, delivery })).rejects.toThrow('INVALID_CART');
  expect(Reflect.getMetadata('controllers', ShippingModule)).toContain(ShippingController);
  expect(Reflect.getMetadata('exports', ShippingModule)).toContain(ShippingService);
});

test('nomenclatures retain bilingual names and exclude lockers, mobile offices and other cities', async () => {
  const request = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(response({ cities: [city] }))
    .mockResolvedValueOnce(
      response({
        offices: [
          office,
          { ...office, isAPS: true },
          { ...office, isMPS: true },
          { ...office, address: { ...office.address, city: { id: 1 } } },
        ],
      }),
    );
  const gateway = new EcontShippingGateway();
  expect(await gateway.cities()).toEqual([city]);
  expect(await gateway.offices(41)).toEqual([
    {
      code: '1171',
      name: office.name,
      nameEn: office.nameEn,
      address: office.address.fullAddress,
      addressEn: office.address.fullAddressEn,
    },
  ]);
  expect(request).toHaveBeenLastCalledWith(
    expect.stringContaining('getOffices.json'),
    expect.objectContaining({ body: '{"countryCode":"BGR","cityID":41}' }),
  );
});

test('office quote validates real codes and sends grams as kg, explicit EUR COD and recipient-paid shipping', async () => {
  const request = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(response({ cities: [city] }))
    .mockResolvedValueOnce(response({ offices: [office] }))
    .mockResolvedValueOnce(response(rate));
  expect(await new EcontShippingGateway().calculate(delivery, 200, 300)).toEqual({
    mode: 'demo',
    shippingCents: 564,
  });
  const body = JSON.parse(request.mock.calls[2]?.[1]?.body as string);
  expect(body).toMatchObject({
    mode: 'calculate',
    label: {
      senderOfficeCode: '1171',
      receiverOfficeCode: '1171',
      weight: 0.2,
      paymentReceiverAmount: 100,
      paymentReceiverAmountIsPercent: true,
      services: {
        cdAmount: 3,
        cdCurrency: 'EUR',
        cdType: 'get',
        cdPayOptions: { method: 'office', officeCode: '1171' },
      },
    },
  });
  expect(body.label.receiverClient).toBeUndefined();
});

test('address quotes preserve address fields and reject an unsupported currency or payment split', async () => {
  const request = jest.spyOn(globalThis, 'fetch');
  const address = {
    kind: 'address' as const,
    cityId: 41,
    street: 'Витоша',
    number: '1',
    details: 'ет. 2',
  };
  request
    .mockResolvedValueOnce(response({ cities: [city] }))
    .mockResolvedValueOnce(response({ validationStatus: 'normal' }))
    .mockResolvedValueOnce(response(rate));
  expect(await new EcontShippingGateway().calculate(address, 100, 150)).toEqual({
    mode: 'demo',
    shippingCents: 564,
  });
  expect(JSON.parse(request.mock.calls[2]?.[1]?.body as string).label.receiverAddress).toEqual({
    city: { id: 41 },
    street: 'Витоша',
    num: '1',
    other: 'ет. 2',
  });
  request
    .mockResolvedValueOnce(response({ cities: [city] }))
    .mockResolvedValueOnce(response({ validationStatus: 'normal' }))
    .mockResolvedValueOnce(response({ label: { ...rate.label, receiverDueAmount: 0 } }));
  await expect(new EcontShippingGateway().calculate(address, 100, 150)).rejects.toThrow(
    'SHIPPING_PAYMENT_MISMATCH',
  );
  request
    .mockResolvedValueOnce(response({ cities: [city] }))
    .mockResolvedValueOnce(response({ validationStatus: 'normal' }))
    .mockResolvedValueOnce(response({ label: { ...rate.label, currency: 'BGN' } }));
  await expect(new EcontShippingGateway().calculate(address, 100, 150)).rejects.toThrow(
    'SHIPPING_UNAVAILABLE',
  );
});

test('unknown cities and office codes never reach tariff calculation', async () => {
  const request = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(response({ cities: [] }));
  await expect(new EcontShippingGateway().calculate(delivery, 100, 150)).rejects.toThrow(
    'INVALID_DELIVERY',
  );
  request
    .mockResolvedValueOnce(response({ cities: [city] }))
    .mockResolvedValueOnce(response({ offices: [{ ...office, code: '9999' }] }));
  await expect(new EcontShippingGateway().calculate(delivery, 100, 150)).rejects.toThrow(
    'INVALID_DELIVERY',
  );
  expect(request).toHaveBeenCalledTimes(3);
});

test('invalid address stops before rate calculation', async () => {
  const request = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(response({ cities: [city] }))
    .mockResolvedValueOnce(response({ validationStatus: 'invalid' }));
  await expect(
    new EcontShippingGateway().calculate(
      { kind: 'address', cityId: 41, street: 'Unknown', number: '1', details: '' },
      100,
      150,
    ),
  ).rejects.toThrow('INVALID_DELIVERY_ADDRESS');
  expect(request).toHaveBeenCalledTimes(2);
});
