import { z } from 'zod';
import { checkoutInputSchema, orderReceiptSchema } from './checkout';
import { gridQuerySchema } from './grid';
export const orderStatusSchema = orderReceiptSchema.shape.status;
export const orderQuerySchema = gridQuerySchema.extend({
  filter: z.enum(['all', ...orderStatusSchema.options]).default('all'),
});
export const orderActionSchema = z.enum([
  'confirm',
  'prepare',
  'ship',
  'deliver',
  'cancel',
  'return',
  'paid',
  'refund',
  'clear_label',
  'label',
  'reconcile',
  'track',
]);
export const orderCommandSchema = z
  .object({
    key: z.string().uuid(),
    revision: z.number().int().nonnegative(),
    action: orderActionSchema,
    note: z.string().trim().min(3).max(500),
    shipmentNumber: z
      .string()
      .regex(/^[0-9]{5,30}$/)
      .optional(),
    restock: z.boolean().default(false),
  })
  .strict();
export const trackingSchema = z.object({
  bg: z.string(),
  en: z.string(),
  checkedAt: z.string().datetime(),
});
export const orderDetailSchema = z.object({
  receipt: orderReceiptSchema,
  input: checkoutInputSchema,
  revision: z.number().int().nonnegative(),
  shipmentNumber: z.string().nullable(),
  tracking: trackingSchema.nullable(),
  history: z.array(
    z.object({
      id: z.string().uuid(),
      action: z.string(),
      note: z.string(),
      actorId: z.string(),
      createdAt: z.string().datetime(),
    }),
  ),
});
export const orderListSchema = z.object({
  items: z.array(
    orderReceiptSchema.extend({ contact: checkoutInputSchema.shape.contact.optional() }),
  ),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
});
export type OrderQuery = z.infer<typeof orderQuerySchema>;
export type OrderCommand = z.infer<typeof orderCommandSchema>;
export type OrderDetail = z.infer<typeof orderDetailSchema>;
export type OrderList = z.infer<typeof orderListSchema>;
