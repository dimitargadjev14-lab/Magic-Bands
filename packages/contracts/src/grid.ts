import { z } from 'zod';
import { accountSummarySchema, roleAuditSchema } from './administration';
import { managedProductSchema } from './product-editor';
export const gridQuerySchema = z
  .object({
    search: z.string().trim().max(100).default(''),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    size: z.coerce
      .number()
      .refine((value) => [10, 20, 50].includes(value))
      .default(20),
    direction: z.enum(['asc', 'desc']).default('asc'),
    filter: z
      .enum([
        'all',
        'published',
        'draft',
        'customer',
        'admin',
        'superadmin',
        'pending',
        'confirmed',
        'preparing',
        'shipped',
        'delivered',
        'cancelled',
        'expired',
        'returned',
      ])
      .default('all'),
  })
  .strict();
const page = { total: z.number().int().nonnegative(), page: z.number().int().positive() };
export const gridSchemas = {
  accounts: z.object({ ...page, items: accountSummarySchema.array() }),
  audit: z.object({ ...page, items: roleAuditSchema }),
  products: z.object({ ...page, items: managedProductSchema.array() }),
};
export type GridKind = keyof typeof gridSchemas;
export type GridQuery = z.infer<typeof gridQuerySchema>;
export type GridResult<K extends GridKind> = z.infer<(typeof gridSchemas)[K]>;
