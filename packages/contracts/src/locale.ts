import { z } from 'zod';
export const localeSchema = z.enum(['bg', 'en']);
export type Locale = z.infer<typeof localeSchema>;
