import type { Delivery, ShippingCity, ShippingOffice } from '@magic/contracts';

export abstract class ShippingGateway {
  abstract cities(): Promise<ShippingCity[]>;
  abstract offices(cityId: number): Promise<ShippingOffice[]>;
  abstract calculate(
    delivery: Delivery,
    weightGrams: number,
    subtotalCents: number,
  ): Promise<{
    mode: 'demo' | 'production';
    shippingCents: number;
  }>;
}
