import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { z } from 'zod';
import type { OrderDetail } from '@magic/contracts';
import { EcontClient } from '../../shipping/public-infrastructure';
import { econtConfig } from '../../shipping/public-infrastructure';
const statusSchema = z.object({
  shipmentNumber: z.string().regex(/^[0-9]{5,30}$/),
  shortDeliveryStatus: z.string().default(''),
  shortDeliveryStatusEn: z.string().default(''),
});
export function orderShipping(order: OrderDetail) {
  const config = econtConfig(process.env);
  if (config.mode !== order.receipt.mode) throw new ConflictException('SHIPMENT_MODE_MISMATCH');
  const client = new EcontClient(config);
  return {
    async create() {
      const { delivery, contact } = order.input;
      const result = await client.create(
        {
          orderNumber: order.receipt.publicNumber,
          senderClient: config.sender,
          senderOfficeCode: config.senderOfficeCode,
          receiverClient: { name: contact.name, phones: [contact.phone], email: contact.email },
          ...(delivery.kind === 'office'
            ? { receiverOfficeCode: delivery.officeCode }
            : {
                receiverAddress: {
                  city: { id: delivery.cityId },
                  street: delivery.street,
                  num: delivery.number,
                  other: delivery.details,
                },
              }),
          packCount: 1,
          shipmentType: 'pack',
          weight: order.receipt.weightGrams / 1000,
          shipmentDescription: 'Bracelets',
          paymentReceiverMethod: 'cash',
          paymentReceiverAmount: 100,
          paymentReceiverAmountIsPercent: true,
          services: {
            cdAmount: order.receipt.subtotalCents / 100,
            cdType: 'get',
            cdCurrency: 'EUR',
            cdPayOptions: { method: 'office', officeCode: '1171', client: config.sender },
          },
        },
        z.object({ label: z.object({ shipmentNumber: statusSchema.shape.shipmentNumber }) }),
      );
      return result.label.shipmentNumber;
    },
    async cancel(number: string) {
      const result = await client.cancel(
        number,
        z.object({
          results: z.array(z.object({ shipmentNum: z.string(), error: z.unknown().optional() })),
        }),
      );
      const item = result.results.find((item) => item.shipmentNum === number);
      if (!item || item.error != null)
        throw new ServiceUnavailableException('SHIPMENT_CANCEL_UNCONFIRMED');
    },
    async track(number: string) {
      const result = await client.read(
        'Shipments/ShipmentService.getShipmentStatuses',
        { shipmentNumbers: [number] },
        z.object({
          shipmentStatuses: z.array(
            z.object({
              status: statusSchema.optional(),
            }),
          ),
        }),
      );
      const status = result.shipmentStatuses.find(
        (item) => item.status?.shipmentNumber === number,
      )?.status;
      if (!status) throw new ServiceUnavailableException('SHIPMENT_STATUS_UNAVAILABLE');
      return {
        bg: status.shortDeliveryStatus,
        en: status.shortDeliveryStatusEn,
        checkedAt: new Date().toISOString(),
      };
    },
  };
}
