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
  const app = await bootstrap(4100, 'http://localhost:3100');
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
