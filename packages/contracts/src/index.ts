import { z } from 'zod';

export const productSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  priceCents: z.number().int().nonnegative(),
  currency: z.literal('EUR'),
});
export const catalogSchema = z.array(productSchema);
export type Product = z.infer<typeof productSchema>;
