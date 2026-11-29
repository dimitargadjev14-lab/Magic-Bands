import { z } from 'zod';
export const bilingualSchema = z
  .object({ bg: z.string().trim().min(1).max(160), en: z.string().trim().min(1).max(160) })
  .strict();
export const variantInputSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{1,64}$/),
    names: bilingualSchema,
    priceCents: z.number().int().min(1).max(10000000).nullable(),
    fulfillment: z.enum(['stock', 'made_to_order', 'unspecified']),
    stock: z.number().int().min(0).max(100000).nullable(),
  })
  .strict()
  .refine((v) => (v.fulfillment === 'stock' ? v.stock !== null : v.stock === null), {
    message: 'Stock must match fulfillment mode',
    path: ['stock'],
  })
  .refine((v) => v.priceCents !== null || v.fulfillment === 'unspecified', {
    message: 'Price required',
    path: ['priceCents'],
  });
export const productInputSchema = z
  .object({
    names: bilingualSchema,
    descriptions: z
      .object({ bg: z.string().trim().max(5000), en: z.string().trim().max(5000) })
      .strict(),
    category: bilingualSchema,
    active: z.boolean(),
    customizable: z.boolean().optional(),
    images: z.array(z.string().uuid()).max(8),
    variants: z.array(variantInputSchema).min(1).max(30),
  })
  .strict()
  .refine((p) => new Set(p.images).size === p.images.length, {
    message: 'Duplicate image',
    path: ['images'],
  })
  .refine((p) => new Set(p.variants.map((v) => v.sku.toLowerCase())).size === p.variants.length, {
    message: 'Duplicate SKU',
    path: ['variants'],
  })
  .refine((p) => !p.active || p.variants.every((v) => v.fulfillment !== 'unspecified'), {
    message: 'Published products require fulfillment',
    path: ['active'],
  })
  .refine(
    (p) =>
      !p.active || !p.customizable || p.variants.every((v) => v.fulfillment === 'made_to_order'),
    { message: 'Custom products require made-to-order fulfillment', path: ['variants'] },
  );
export const managedProductSchema = z.object({
  id: z.string().uuid(),
  revision: z.number().int().nonnegative(),
  names: bilingualSchema,
  descriptions: z.object({ bg: z.string(), en: z.string() }),
  category: bilingualSchema,
  active: z.boolean(),
  customizable: z.boolean().optional(),
  images: z.array(z.string().uuid()),
  variants: z.array(variantInputSchema),
  legacyId: z.string().nullable(),
});
export const productUpdateSchema = z
  .object({ revision: z.number().int().nonnegative(), product: productInputSchema })
  .strict();
export const mediaResultSchema = z.object({ id: z.string().uuid() });
export type ProductInput = z.infer<typeof productInputSchema>;
export type ManagedProduct = z.infer<typeof managedProductSchema>;
export type ProductVariant = z.infer<typeof variantInputSchema>;

export const productArchiveSchema = z.object({ revision: z.number().int().nonnegative() }).strict();
