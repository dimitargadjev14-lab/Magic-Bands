import { installTestControl } from './e2e-control';
import { OrderWorker } from '../src/modules/checkout/application/order-worker.service';
import { EcontClient } from '../src/modules/shipping/infrastructure/econt-client';
// Deterministic external-carrier fixture for isolated browser tests only.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { BadRequestException } from '@nestjs/common';
import { bootstrap } from '../src/bootstrap';
import { ShippingGateway } from '../src/modules/shipping/application/shipping.gateway';
async function start() {
  const target = new URL(process.env.DATABASE_URL ?? '');
  assert.equal(target.pathname, '/magic_bands_test');
  assert.ok(['localhost', '127.0.0.1'].includes(target.hostname));
  let shipment = 10000000;
  EcontClient.prototype.create = async (_label, schema) =>
    schema.parse({ label: { shipmentNumber: String(++shipment) } });
  EcontClient.prototype.cancel = async (number, schema) =>
    schema.parse({ results: [{ shipmentNum: number }] });
  EcontClient.prototype.read = async (_method, payload, schema) =>
    schema.parse({
      shipmentStatuses: [
        {
          status: {
            shipmentNumber: (payload as { shipmentNumbers: string[] }).shipmentNumbers[0],
            shortDeliveryStatus: 'Доставена',
            shortDeliveryStatusEn: 'Delivered',
          },
        },
      ],
    });
  const app = await bootstrap(4100, 'http://localhost:3100', '127.0.0.1', installTestControl);
  app.get(OrderWorker).onModuleDestroy();
  const gateway = app.get(ShippingGateway);
  gateway.cities = async () => [{ id: 41, name: 'София', nameEn: 'Sofia', postCode: '1000' }];
  gateway.offices = async (cityId) =>
    cityId === 41
      ? [
          {
            code: '1171',
            name: 'София Стрелбище',
            nameEn: 'Sofia Strelbishte',
            address: 'Кестенова гора 21',
            addressEn: 'Kestenova gora 21',
          },
        ]
      : [];
  gateway.calculate = async (delivery) => {
    if (delivery.cityId !== 41 || (delivery.kind === 'office' && delivery.officeCode !== '1171'))
      throw new BadRequestException('INVALID_DELIVERY');
    return { mode: 'demo', shippingCents: 300 };
  };
}
void start();
