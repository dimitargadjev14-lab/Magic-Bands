import { checkoutInputSchema } from '@magic/contracts';
import type { CheckoutInput } from '@magic/contracts';
export function checkoutErrors(input: CheckoutInput) {
  const result = checkoutInputSchema.safeParse(input);
  const errors: Record<string, string> = {};
  if (!result.success)
    for (const issue of result.error.issues) {
      const key = issue.path.at(-1);
      if (typeof key === 'string')
        errors[key] =
          `invalid${key === 'cityId' ? 'City' : key === 'officeCode' ? 'Office' : key[0]?.toUpperCase() + key.slice(1)}`;
    }
  return errors;
}
