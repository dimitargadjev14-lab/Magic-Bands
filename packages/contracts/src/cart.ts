import { z } from 'zod';
export const colorSchema = z.enum([
  'red',
  'yellow',
  'green',
  'darkGreen',
  'purple',
  'orange',
  'blue',
  'pink',
]);
export const customizationSchema = z
  .object({
    loops: z.union([z.literal(20), z.literal(40)]),
    colors: z
      .array(colorSchema)
      .min(1)
      .max(8)
      .refine((colors) => new Set(colors).size === colors.length),
  })
  .strict();
export const cartItemSchema = z
  .object({
    productId: z.string().uuid(),
    sku: z.string().regex(/^[A-Z0-9_-]{1,64}$/),
    quantity: z.number().int().min(1).max(99),
    customization: customizationSchema.optional(),
  })
  .strict();
export type CartItem = z.infer<typeof cartItemSchema>;
export type Customization = z.infer<typeof customizationSchema>;
export const cartRequestSchema = z
  .object({ items: z.array(cartItemSchema).max(50) })
  .strict()
  .refine(
    (cart) => new Set(cart.items.map(cartItemKey)).size === cart.items.length,
    'Duplicate cart item',
  );
export function cartItemKey(item: CartItem) {
  return JSON.stringify([
    item.productId,
    item.sku,
    item.customization?.loops,
    item.customization?.colors.slice().sort(),
  ]);
}
export const quoteLineSchema = z.object({
  key: z.string(),
  item: cartItemSchema,
  names: z.object({ bg: z.string(), en: z.string() }),
  imageId: z.string().uuid().nullable().optional(),
  variantNames: z.object({ bg: z.string(), en: z.string() }),
  unitCents: z.number().int().nonnegative(),
  available: z.number().int().nonnegative(),
  issue: z.enum(['unavailable', 'configuration', 'quantity']).nullable(),
});
export const cartQuoteSchema = z.object({
  lines: z.array(quoteLineSchema),
  subtotalCents: z.number().int().nonnegative(),
  valid: z.boolean(),
  currency: z.literal('EUR'),
});
export type CartQuote = z.infer<typeof cartQuoteSchema>;
export type QuoteLine = z.infer<typeof quoteLineSchema>;
export const savedCartSchema = z
  .object({
    version: z.literal(1),
    items: z
      .array(cartItemSchema.extend({ observedUnitCents: z.number().int().min(0).max(10000000) }))
      .max(50),
  })
  .strict();
export type SavedCartItem = z.infer<typeof savedCartSchema>['items'][number];

export const customStartingPriceCents = 120;
export function customizationPrice(config: Customization) {
  return (config.loops === 20 ? 100 : 150) + config.colors.length * (config.loops === 20 ? 20 : 40);
}
