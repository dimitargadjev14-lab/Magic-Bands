import { z } from 'zod';
export const checkoutDraftSchema = z.object({
  name: z.string().max(120),
  email: z.string().max(254),
  phone: z.string().max(40),
  cityId: z.number().int().nonnegative(),
  kind: z.enum(['office', 'address']),
  officeCode: z.string().max(40),
  street: z.string().max(200),
  number: z.string().max(40),
  details: z.string().max(500),
});
