import { BadRequestException, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { shippingCitySchema } from '@magic/contracts';
import type { Delivery } from '@magic/contracts';
import { ShippingGateway } from '../application/shipping.gateway';
import { EcontClient } from './econt-client';
import { econtConfig } from './econt-config';

const cityResponse = z.object({ cities: z.array(shippingCitySchema) });
const officeResponse = z.object({
  offices: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      nameEn: z.string(),
      isAPS: z.boolean(),
      isMPS: z.boolean(),
      address: z.object({
        city: z.object({ id: z.number() }),
        fullAddress: z.string(),
        fullAddressEn: z.string(),
      }),
    }),
  ),
});
const rateResponse = z.object({
  label: z.object({
    totalPrice: z.number().finite().nonnegative().max(100000),
    receiverDueAmount: z.number().finite().nonnegative(),
    currency: z.literal('EUR'),
  }),
});
const addressResponse = z.object({ validationStatus: z.string() });

@Injectable()
export class EcontShippingGateway extends ShippingGateway {
  async cities() {
    const client = new EcontClient(econtConfig(process.env));
    return (
      await client.read(
        'Nomenclatures/NomenclaturesService.getCities',
        { countryCode: 'BGR' },
        cityResponse,
      )
    ).cities;
  }
  async offices(cityId: number) {
    const client = new EcontClient(econtConfig(process.env));
    const result = await client.read(
      'Nomenclatures/NomenclaturesService.getOffices',
      { countryCode: 'BGR', cityID: cityId },
      officeResponse,
    );
    return result.offices
      .filter((office) => !office.isAPS && !office.isMPS && office.address.city.id === cityId)
      .map((office) => ({
        code: office.code,
        name: office.name,
        nameEn: office.nameEn,
        address: office.address.fullAddress,
        addressEn: office.address.fullAddressEn,
      }));
  }
  async calculate(delivery: Delivery, weightGrams: number, subtotalCents: number) {
    const cities = await this.cities();
    if (!cities.some((city) => city.id === delivery.cityId))
      throw new BadRequestException('INVALID_DELIVERY');
    if (
      delivery.kind === 'office' &&
      !(await this.offices(delivery.cityId)).some((office) => office.code === delivery.officeCode)
    )
      throw new BadRequestException('INVALID_DELIVERY');
    const config = econtConfig(process.env);
    const receiver =
      delivery.kind === 'office'
        ? { receiverOfficeCode: delivery.officeCode }
        : {
            receiverAddress: {
              city: { id: delivery.cityId },
              street: delivery.street,
              num: delivery.number,
              other: delivery.details,
            },
          };
    const client = new EcontClient(config);
    if (receiver.receiverAddress) {
      const validated = await client.read(
        'Nomenclatures/AddressService.validateAddress',
        { address: receiver.receiverAddress },
        addressResponse,
      );
      if (!['normal', 'processed'].includes(validated.validationStatus.toLowerCase()))
        throw new BadRequestException('INVALID_DELIVERY_ADDRESS');
    }
    const result = await client.calculate(
      {
        ...receiver,
        senderClient: config.sender,
        senderOfficeCode: config.senderOfficeCode,
        packCount: 1,
        shipmentType: 'pack',
        weight: weightGrams / 1000,
        shipmentDescription: 'Bracelets',
        paymentReceiverMethod: 'cash',
        paymentReceiverAmount: 100,
        paymentReceiverAmountIsPercent: true,
        services: {
          cdAmount: subtotalCents / 100,
          cdType: 'get',
          cdCurrency: 'EUR',
          cdPayOptions: { method: 'office', officeCode: '1171', client: config.sender },
        },
      },
      rateResponse,
    );
    if (result.label.totalPrice !== result.label.receiverDueAmount)
      throw new BadRequestException('SHIPPING_PAYMENT_MISMATCH');
    return { mode: config.mode, shippingCents: Math.round(result.label.totalPrice * 100) };
  }
}
