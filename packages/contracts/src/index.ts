import { z } from 'zod';

export const localeSchema = z.enum(['bg', 'en']);
export type Locale = z.infer<typeof localeSchema>;

export const productSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  priceCents: z.number().int().nonnegative(),
  currency: z.literal('EUR'),
  translations: z
    .object({ bg: z.string().min(1).optional(), en: z.string().min(1).optional() })
    .optional(),
});
export const catalogSchema = z.array(productSchema);
export type Product = z.infer<typeof productSchema>;

export * from './identity';
export * from './administration';
