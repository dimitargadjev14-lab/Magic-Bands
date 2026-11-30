import { z } from 'zod';
import { cartRequestSchema, quoteLineSchema } from './cart';
import { deliverySchema, shippingQuoteSchema } from './shipping';
import { emailSchema } from './identity';

export const checkoutInputSchema = z
  .object({
    cart: cartRequestSchema,
    delivery: deliverySchema,
    contact: z
      .object({
        name: z.string().trim().min(3).max(120),
        email: emailSchema,
        phone: z
          .string()
          .trim()
          .regex(/^(?:\+?359|0)[0-9]{9}$/)
          .transform((phone) =>
            phone.startsWith('0')
              ? `+359${phone.slice(1)}`
              : phone.startsWith('+')
                ? phone
                : `+${phone}`,
          ),
      })
      .strict(),
    locale: z.enum(['bg', 'en']),
  })
  .strict();
export type CheckoutInput = z.infer<typeof checkoutInputSchema>;
export const checkoutQuoteSchema = shippingQuoteSchema.extend({
  id: z.string().uuid(),
  expiresAt: z.string().datetime(),
  lines: z.array(quoteLineSchema),
});
export type CheckoutQuote = z.infer<typeof checkoutQuoteSchema>;
export const placeOrderSchema = z
  .object({ quoteId: z.string().uuid(), key: z.string().uuid() })
  .strict();
export type PlaceOrder = z.infer<typeof placeOrderSchema>;
export const orderAccessSchema = z.object({ key: z.string().uuid() }).strict();
export const orderReceiptSchema = shippingQuoteSchema.extend({
  publicNumber: z.string().regex(/^MB-[0-9]{6,10}$/),
  id: z.string().uuid(),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  status: z.enum([
    'pending',
    'confirmed',
    'preparing',
    'shipped',
    'delivered',
    'cancelled',
    'expired',
    'returned',
  ]),
  paymentStatus: z.enum(['unpaid', 'paid', 'refunded']),
  shipmentStatus: z.enum(['unprepared', 'uncertain', 'ready']),
  paymentMethod: z.literal('cash_on_delivery'),
  lines: z.array(quoteLineSchema),
});
export type OrderReceipt = z.infer<typeof orderReceiptSchema>;

export const checkoutAttemptSchema = placeOrderSchema.extend({ completed: z.boolean() });
export type CheckoutAttempt = z.infer<typeof checkoutAttemptSchema>;
