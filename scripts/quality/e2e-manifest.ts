export const foundationScenarios = [
  'seo',
  'catalog-real-database',
  'catalog-filter',
  'catalog-recovery',
  'catalog-keyboard',
  'language-switch',
  'language-persistence',
  'language-fallback',
  'storefront-navigation',
  'storefront-states',
  'accessibility',
  'accessibility-commerce',
  'auth-lifecycle',
  'auth-language-recovery',
  'admin-roles',
  'admin-settings',
  'product-management',
  'product-permissions',
  'cart-recovery',
  'customizer-cart',
  'checkout-cod',
  'checkout-recovery',
  'checkout-account',
  'checkout-race',
  'checkout-session',
  'purchase-lifecycle',
  'guest-claim',
  'last-superadmin',
  'fixture-isolation',
  'checkout-validation',
  'ui-grid',
  'orders',
];
export function manifestErrors(specs: string): string[] {
  return foundationScenarios
    .filter((id) => !specs.includes(`@${id}`))
    .map((id) => `Missing E2E scenario: ${id}`);
}
