import { z } from 'zod';
import { cartRequestSchema } from './cart';

export const deliverySchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('office'),
      cityId: z.number().int().positive(),
      officeCode: z.string().regex(/^\d{4}$/),
    })
    .strict(),
  z
    .object({
      kind: z.literal('address'),
      cityId: z.number().int().positive(),
      street: z.string().trim().min(2).max(100),
      number: z.string().trim().min(1).max(10),
      details: z.string().trim().max(200),
    })
    .strict(),
]);
export type Delivery = z.infer<typeof deliverySchema>;
export const shippingRequestSchema = z
  .object({ cart: cartRequestSchema, delivery: deliverySchema })
  .strict();
export const shippingCitySchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  nameEn: z.string(),
  postCode: z.string(),
});
export const shippingOfficeSchema = z.object({
  code: z.string(),
  name: z.string(),
  nameEn: z.string(),
  address: z.string(),
  addressEn: z.string(),
});
export type ShippingCity = z.infer<typeof shippingCitySchema>;
export type ShippingOffice = z.infer<typeof shippingOfficeSchema>;
export const shippingQuoteSchema = z.object({
  mode: z.enum(['demo', 'production']),
  currency: z.literal('EUR'),
  subtotalCents: z.number().int().nonnegative(),
  shippingCents: z.number().int().nonnegative(),
  totalCents: z.number().int().nonnegative(),
  weightGrams: z.number().int().positive(),
});
export type ShippingQuote = z.infer<typeof shippingQuoteSchema>;
