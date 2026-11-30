import { ServiceUnavailableException } from '@nestjs/common';
import type { z } from 'zod';
import type { econtConfig } from './econt-config';

type ReadMethod =
  | 'Nomenclatures/NomenclaturesService.getCities'
  | 'Nomenclatures/NomenclaturesService.getOffices'
  | 'Nomenclatures/AddressService.validateAddress'
  | 'Shipments/ShipmentService.getShipmentStatuses';

export class EcontClient {
  constructor(private readonly config: ReturnType<typeof econtConfig>) {}

  read<T>(method: ReadMethod, payload: unknown, schema: z.ZodType<T>) {
    return this.request(method, payload, schema);
  }

  calculate<T>(label: object, schema: z.ZodType<T>) {
    return this.request('Shipments/LabelService.createLabel', { label, mode: 'calculate' }, schema);
  }

  create<T>(label: object, schema: z.ZodType<T>) {
    return this.request('Shipments/LabelService.createLabel', { label, mode: 'create' }, schema);
  }

  cancel<T>(shipmentNumber: string, schema: z.ZodType<T>) {
    return this.request(
      'Shipments/LabelService.deleteLabels',
      { shipmentNumbers: [shipmentNumber] },
      schema,
    );
  }

  private async request<T>(method: string, payload: unknown, schema: z.ZodType<T>): Promise<T> {
    try {
      const response = await fetch(`${this.config.baseUrl}${method}.json`, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${Buffer.from(`${this.config.username}:${this.config.password}`).toString('base64')}`,
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error('ECONT_REQUEST_FAILED');
      return schema.parse(await response.json());
    } catch {
      // Provider errors may contain credentials or customer data. Never forward them.
      throw new ServiceUnavailableException('SHIPPING_UNAVAILABLE');
    }
  }
}
