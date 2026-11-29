import { z } from 'zod';
import { emailSchema, profileSchema } from './identity';

export const accountListQuerySchema = z
  .object({
    search: z.string().trim().max(100).default(''),
    page: z.coerce.number().int().min(1).max(10000).default(1),
  })
  .strict();
export const accountSummarySchema = profileSchema.extend({
  verified: z.boolean(),
  disabled: z.boolean(),
});
export const accountListSchema = z.object({
  items: z.array(accountSummarySchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
});
export type AccountSummary = z.infer<typeof accountSummarySchema>;
export const adminOverviewSchema = z.object({
  products: z.number().int().nonnegative(),
  activeProducts: z.number().int().nonnegative(),
});
export const roleAuditSchema = z.array(
  z.object({
    id: z.string().uuid(),
    actor: z.string(),
    target: z.string(),
    previousRole: profileSchema.shape.role,
    nextRole: profileSchema.shape.role,
    createdAt: z.string().datetime(),
  }),
);
export const storeSettingsSchema = z.object({ contactEmail: emailSchema.nullable() }).strict();
export type StoreSettings = z.infer<typeof storeSettingsSchema>;
export type AccountList = z.infer<typeof accountListSchema>;
export type AdminOverview = z.infer<typeof adminOverviewSchema>;
export type RoleAudit = z.infer<typeof roleAuditSchema>;
