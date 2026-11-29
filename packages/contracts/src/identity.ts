import { z } from 'zod';

export const roleSchema = z.enum(['customer', 'admin', 'superadmin']);
export type Role = z.infer<typeof roleSchema>;
export const profileSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: roleSchema,
  locale: z.enum(['bg', 'en']),
});
export type Profile = z.infer<typeof profileSchema>;
export const roleChangeSchema = z.object({ role: roleSchema }).strict();
export const profileUpdateSchema = z.object({ locale: z.enum(['bg', 'en']) }).strict();

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z.string().min(12).max(128);
export const credentialsSchema = z
  .object({ email: emailSchema, password: passwordSchema })
  .strict();
export const registrationSchema = credentialsSchema.extend({ locale: z.enum(['bg', 'en']) });
export const emailRequestSchema = z
  .object({ email: emailSchema, locale: z.enum(['bg', 'en']) })
  .strict();
export const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const verificationSchema = z.object({ token: tokenSchema }).strict();
export const resetPasswordSchema = verificationSchema.extend({ password: passwordSchema });
